"""État de l'historique réel publié dans Redis par `official-data` (EXT-242, A.2 n° 1) : la
supervision de core-api le lit, comme l'état du fil des prix et des actualités, sans lire la base
de market-engine (chaque service garde son schéma)."""

import json
import logging
from datetime import date, datetime

from redis import Redis
from redis.exceptions import RedisError
from sqlalchemy import Engine

from app.domain.history_freshness import history_freshness
from app.services.candle_repository import CandleRepository
from app.services.history_import import BOND_SOURCE, PRICE_SOURCE

HISTORY_STATUS_KEY = "history:status"
# Les historiques réels : Yahoo Finance, et les obligations calculées sur les courbes officielles
REAL_HISTORY_SOURCES = frozenset({PRICE_SOURCE, BOND_SOURCE})

_logger = logging.getLogger(__name__)


def publish_history_status(redis: Redis, engine: Engine, now: datetime) -> None:
    candles = CandleRepository(engine)
    real = [
        extent
        for extent in candles.history_ranges().values()
        if extent.source in REAL_HISTORY_SOURCES
    ]
    live = candles.last_live_days()
    # En retard seulement si l'instrument cote encore : un titre retiré de la cote (KVUE, arrêté au
    # 30/10) n'a plus de séance à ajouter, il ne rend pas la supervision « dégradée » pour toujours
    freshness = history_freshness(
        (extent.last_day for extent in real if live.get(extent.symbol, date.min) > extent.last_day),
        now.date(),
    )
    status = {
        "checkedAt": now.isoformat(),
        "referenceDay": freshness.reference_day.isoformat(),
        "instruments": len(real),
        "late": freshness.late,
        "oldestLastDay": (
            None if freshness.oldest_last_day is None else freshness.oldest_last_day.isoformat()
        ),
    }
    try:
        redis.set(HISTORY_STATUS_KEY, json.dumps(status))
    except RedisError:
        _logger.exception("état de l'historique non publié : nouvel essai à la prochaine collecte")
