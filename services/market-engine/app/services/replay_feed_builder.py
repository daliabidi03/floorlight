"""Prépare le fil du mode Rejeu : catalogue, historique journalier et horloge virtuelle."""

from datetime import date, datetime, timedelta

from sqlalchemy import Engine

from app.domain.engine_settings import EngineSettings
from app.domain.instrument import Market
from app.domain.replay import ReplayClock
from app.services.candle_repository import CandleRepository
from app.services.catalogue_repository import CatalogueRepository
from app.services.replay_feed import ReplayFeed

# Quelques jours avant le départ : la clôture précédente du premier jour rejoué est connue.
LOOKBACK_DAYS = 14


def build_replay_feed(
    engine: Engine,
    settings: EngineSettings,
    now: datetime,
    resume_at: datetime | None,
    session_hours_override: bool | None,
) -> ReplayFeed:
    """Rejeu à partir de `settings.replay_start_date`, ou repris à `resume_at` (redémarrage)."""
    if settings.replay_start_date is None:
        raise ValueError("le mode Rejeu demande une date de départ")
    catalogue = CatalogueRepository(engine)
    markets = {market.code: market for market in catalogue.list_markets()}
    first_day = settings.replay_start_date - timedelta(days=LOOKBACK_DAYS)
    start = resume_at or replay_start(list(markets.values()), settings.replay_start_date)
    return ReplayFeed(
        instruments=catalogue.list_instruments(),
        markets=markets,
        settings=settings,
        history=CandleRepository(engine).daily_history_since(first_day),
        clock=ReplayClock(start, now, settings.replay_speed),
        is_session_schedule_enforced=session_hours_override,
    )


def replay_start(markets: list[Market], start_date: date) -> datetime:
    """Début de la première journée de bourse de la date de départ, toutes places confondues.

    Ex. pour le 02/03/2020 : le Forex commence sa journée la veille à 17:00 à New York ; les
    autres places la commencent à minuit chez elles. Aucune journée n'est rejouée à moitié.
    """
    return min(market.schedule.trading_day_bounds(start_date)[0] for market in markets)
