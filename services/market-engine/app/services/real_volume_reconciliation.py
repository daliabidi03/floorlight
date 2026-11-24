"""Le volume journalier des séances réelles terminées, remis au volume publié par le fournisseur
(EXT-240, ADR-107 D9, AUD-03, F-MKT-11).

Le fil Réel différé ne connaît le volume d'une séance qu'aux réponses détaillées de Yahoo : un
instrument peu regardé n'en reçoit que de groupées (sans volume), et sa bougie journalière reste à 0
ou incomplète. Chaque soir (official-data), puis à la demande (`task data:rebuild-real-candles`),
chaque séance **terminée** reprend le volume journalier publié par Yahoo (graphique journalier, le
même que l'historique de `task data:download`). La séance en cours n'est jamais touchée : le fil y
ajoute encore ses écarts.
"""

import logging
import time
from collections.abc import Callable
from datetime import UTC, date, datetime
from datetime import time as day_time
from decimal import Decimal

from sqlalchemy import text
from sqlalchemy.engine import Engine

from app.domain.candles import Candle, trading_date
from app.domain.quote_route import QuoteProvider
from app.services.catalogue_repository import CatalogueRepository
from app.services.history_download import PAUSE_SECONDS, YAHOO_CHART_URL, http_client
from app.services.history_sources import parse_yahoo_chart

LOGGER = logging.getLogger(__name__)
REAL_SOURCE = "REAL_DELAYED"
DAY_SECONDS = 86_400
HTTP_OK = 200


def completed_sessions(candles: list[Candle], since: date, in_progress: date) -> list[Candle]:
    """Les séances de `since` à la veille de la séance en cours : celle-ci appartient encore au fil,
    qui y ajoute ses écarts ; un cumul posé en pleine séance ne concorderait plus avec eux."""
    return [candle for candle in candles if since <= candle.open_time.date() < in_progress]


def reconcile_daily_volumes(
    engine: Engine,
    since: date,
    now: datetime,
    on_progress: Callable[[], None] = lambda: None,
) -> str:
    """Remet le volume des bougies D1 série REAL des séances terminées depuis `since` ; rend un
    résumé. `on_progress` est appelé après chaque instrument (battement de cœur du processus)."""
    catalogue = CatalogueRepository(engine)
    markets = {market.code: market for market in catalogue.list_markets()}
    instruments = {instrument.symbol: instrument for instrument in catalogue.list_instruments()}
    scales = catalogue.provider_price_scales()
    update = text(
        """
        UPDATE candles SET volume = :volume
        WHERE symbol = :symbol AND timeframe = 'D1' AND series = 'REAL' AND source = :source
          AND open_time = :open_time
        """
    )
    start = int(datetime.combine(since, day_time(0), tzinfo=UTC).timestamp())
    end = int(now.timestamp()) + DAY_SECONDS
    updated = instruments_done = failures = 0
    with http_client() as client:
        for symbol, route in sorted(catalogue.quote_routes().items()):
            if route.provider is not QuoteProvider.YAHOO_FINANCE:
                continue
            instrument = instruments[symbol]
            schedule = markets[instrument.market_code].schedule
            in_progress = trading_date(now, schedule.timezone, schedule.trading_day_starts_at)
            response = client.get(
                YAHOO_CHART_URL.format(ticker=route.ticker),
                params={"period1": start, "period2": end, "interval": "1d"},
            )
            time.sleep(PAUSE_SECONDS)
            on_progress()
            if response.status_code != HTTP_OK:
                failures += 1
                LOGGER.warning("Yahoo %s : %s", route.ticker, response.status_code)
                continue
            candles = parse_yahoo_chart(
                response.json(),
                instrument.tick_size,
                schedule.timezone,
                schedule.trading_day_starts_at,
                scales.get(symbol, Decimal(1)),
            )
            rows = [
                {
                    "symbol": symbol,
                    "volume": candle.volume,
                    "source": REAL_SOURCE,
                    "open_time": candle.open_time,
                }
                for candle in completed_sessions(candles, since, in_progress)
            ]
            if rows:
                with engine.begin() as connection:
                    for row in rows:
                        updated += connection.execute(update, row).rowcount
            instruments_done += 1
    return (
        f"{instruments_done} instruments relus chez Yahoo ({failures} sans réponse) : "
        f"{updated} bougies D1 de séances terminées remises au volume journalier publié"
    )
