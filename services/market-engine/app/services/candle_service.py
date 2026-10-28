"""Bougies d'un graphique (UI-07) : historique et direct assemblés selon le mode du moteur."""

from dataclasses import dataclass
from datetime import UTC, date, datetime, time, timedelta

from app.domain.candles import Candle, CandleSeries, Timeframe, aggregate_daily
from app.domain.engine_settings import EngineSettings, MarketMode
from app.services.candle_repository import CandleRepository, StoredCandle
from app.services.catalogue_repository import CatalogueRepository
from app.services.data_source_repository import DataSource, DataSourceRepository
from app.services.errors import InstrumentNotFoundError
from app.services.simulation_repository import SimulationRepository

# Une semaine compte au plus 5 bougies D1, un mois 23 : de quoi remplir `limit` périodes.
DAILY_CANDLES_PER_PERIOD = {Timeframe.W1: 5, Timeframe.MN1: 23}
MAX_DAILY_CANDLES = 6_000


@dataclass(frozen=True, slots=True)
class ChartCandle:
    candle: Candle
    source: str


@dataclass(frozen=True, slots=True)
class ChartCandles:
    symbol: str
    timeframe: Timeframe
    candles: list[ChartCandle]
    sources: list[DataSource]


class CandleService:
    def __init__(
        self,
        candles: CandleRepository,
        catalogue: CatalogueRepository,
        simulation: SimulationRepository,
        sources: DataSourceRepository,
    ) -> None:
        self.candles = candles
        self.catalogue = catalogue
        self.simulation = simulation
        self.sources = sources

    def chart(self, symbol: str, timeframe: Timeframe, limit: int) -> ChartCandles:
        instrument = self.catalogue.find_instrument(symbol)
        if instrument is None or not instrument.is_active:
            raise InstrumentNotFoundError(symbol)
        settings = self.simulation.engine_settings()
        if timeframe in (Timeframe.M1, Timeframe.M5, Timeframe.H1):
            stored = self.candles.load(symbol, timeframe, [_live_series(settings.mode)], limit)
            chart = [ChartCandle(item.candle, item.source) for item in stored]
        else:
            daily = self._daily(symbol, settings, _daily_needed(timeframe, limit))
            chart = _aggregate(daily, timeframe)[-limit:]
        return ChartCandles(
            symbol=symbol,
            timeframe=timeframe,
            candles=chart,
            sources=self.sources.find_all(item.source for item in chart),
        )

    def _daily(self, symbol: str, settings: EngineSettings, needed: int) -> list[ChartCandle]:
        """Historique journalier, puis les journées du moteur (direct ou rejeu) qui suivent.

        En rejeu, l'historique s'arrête à la date de départ : les journées qui suivent sont
        celles déjà rejouées, jamais les journées réelles à venir.
        """
        replay_start = _replay_start(settings)
        stored = [
            *self.candles.load(
                symbol, Timeframe.D1, [CandleSeries.HISTORICAL], needed, before=replay_start
            ),
            *self.candles.load(symbol, Timeframe.D1, [_live_series(settings.mode)], needed),
        ]
        by_day: dict[datetime, StoredCandle] = {}
        for item in stored:
            known = by_day.get(item.candle.open_time)
            # Le même jour en historique et en direct : la bougie du moteur est la plus à jour.
            if known is None or item.series is not CandleSeries.HISTORICAL:
                by_day[item.candle.open_time] = item
        ordered = sorted(by_day.values(), key=lambda item: item.candle.open_time)[-needed:]
        return [ChartCandle(item.candle, item.source) for item in ordered]


def _replay_start(settings: EngineSettings) -> datetime | None:
    if settings.mode is not MarketMode.HISTORICAL_REPLAY or settings.replay_start_date is None:
        return None
    return datetime.combine(settings.replay_start_date, time(0), tzinfo=UTC)


def _live_series(mode: MarketMode) -> CandleSeries:
    return CandleSeries.REPLAY if mode is MarketMode.HISTORICAL_REPLAY else CandleSeries.LIVE


def _daily_needed(timeframe: Timeframe, limit: int) -> int:
    return min(MAX_DAILY_CANDLES, limit * DAILY_CANDLES_PER_PERIOD.get(timeframe, 1))


def _aggregate(daily: list[ChartCandle], timeframe: Timeframe) -> list[ChartCandle]:
    if timeframe is Timeframe.D1:
        return daily
    periods = aggregate_daily((item.candle for item in daily), timeframe)
    # Source d'une semaine ou d'un mois : celle de sa dernière journée (la plus récente).
    last_source: dict[date, str] = {}
    for item in daily:
        last_source[_period_start(item.candle.open_time.date(), timeframe)] = item.source
    return [ChartCandle(period, last_source[period.open_time.date()]) for period in periods]


def _period_start(day: date, timeframe: Timeframe) -> date:
    if timeframe is Timeframe.W1:
        return day - timedelta(days=day.weekday())
    return day.replace(day=1)
