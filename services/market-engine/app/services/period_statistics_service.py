"""Relevé des mesures de période de chaque instrument (ADR-022, F-MKT-19 à F-MKT-22).

Fait tous les quarts d'heure par le processus `official-data`, jamais dans une requête : il relit
tout l'historique journalier du catalogue (plus d'un million de séances). Les séances sont celles
des graphiques (UI-07) : l'historique, puis les journées du moteur dans son mode.
"""

import logging
from collections.abc import Callable, Sequence
from datetime import date, datetime

from app.domain.candles import Timeframe, trading_date
from app.domain.market_overview import (
    SESSIONS_IN_PERIOD,
    DailyBar,
    OverviewPeriod,
    downsample,
    period_statistics,
)
from app.services.candle_repository import SYNTHETIC_SOURCE
from app.services.candle_service import MAX_DAILY_CANDLES, CandleService
from app.services.catalogue_repository import CatalogueRepository
from app.services.period_statistics_repository import (
    PeriodStatisticsRepository,
    StoredStatistics,
)

_logger = logging.getLogger(__name__)

# Instruments écrits par transaction : une lecture voit des relevés entiers, jamais une moitié
WRITE_BATCH = 100


class PeriodStatisticsRefresh:
    def __init__(
        self,
        candles: CandleService,
        catalogue: CatalogueRepository,
        repository: PeriodStatisticsRepository,
        clock: Callable[[], datetime],
        after_each_batch: Callable[[], None] = lambda: None,
    ) -> None:
        self.candles = candles
        self.catalogue = catalogue
        self.repository = repository
        self.clock = clock
        self.after_each_batch = after_each_batch

    def refresh(self, symbols: Sequence[str] | None = None) -> int:
        """Recalcule les mesures de chaque instrument actif (ou des seuls `symbols`) ; renvoie le
        nombre d'instruments mesurés (zéro tant qu'aucun historique n'existe)."""
        computed_at = self.clock()
        markets = {market.code: market for market in self.catalogue.list_markets()}
        pending: list[StoredStatistics] = []
        measured = 0
        wanted = [
            instrument
            for instrument in self.catalogue.list_instruments()
            if symbols is None or instrument.symbol in symbols
        ]
        for index, instrument in enumerate(wanted, start=1):
            schedule = markets[instrument.market_code].schedule
            # La journée de bourse en cours : son volume n'est pas complet (F-MKT-22)
            in_progress = trading_date(
                computed_at, schedule.timezone, schedule.trading_day_starts_at
            )
            found = self._statistics_of(instrument.symbol, computed_at, in_progress)
            pending.extend(found)
            measured += 1 if found else 0
            if index % WRITE_BATCH == 0:
                self.repository.replace(pending)
                pending = []
                self.after_each_batch()
        self.repository.replace(pending)
        _logger.info("mesures de période relevées", extra={"instruments": measured})
        return measured

    def _statistics_of(
        self, symbol: str, computed_at: datetime, in_progress: date | None = None
    ) -> list[StoredStatistics]:
        chart = self.candles.chart(symbol, Timeframe.D1, MAX_DAILY_CANDLES)
        daily = [
            DailyBar(
                day=item.candle.open_time.date(),
                close=float(item.candle.close),
                high=float(item.candle.high),
                low=float(item.candle.low),
                volume=float(item.candle.volume),
            )
            for item in chart.candles
        ]
        is_synthetic = any(item.source == SYNTHETIC_SOURCE for item in chart.candles)
        found: list[StoredStatistics] = []
        for period in OverviewPeriod:
            statistics = period_statistics(daily, period, in_progress)
            if statistics is not None:
                found.append(
                    StoredStatistics(
                        symbol,
                        statistics,
                        is_synthetic,
                        computed_at,
                        points=_sparkline(daily, period),
                    )
                )
        return found


def _sparkline(daily: list[DailyBar], period: OverviewPeriod) -> list[tuple[date, float]]:
    """Clôtures de la période, séance de départ comprise, réduites à une courbe miniature. Celle
    d'un jour se dessine en direct, sur les bougies de 5 minutes (pas ici)."""
    if period is OverviewPeriod.ONE_DAY:
        return []
    sessions = SESSIONS_IN_PERIOD[period]
    window = daily if sessions is None else daily[-(sessions + 1) :]
    return downsample([(bar.day, bar.close) for bar in window])
