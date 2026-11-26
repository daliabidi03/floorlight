"""Bougies d'un graphique (UI-07) : historique et direct assemblés selon le mode du moteur."""

from collections.abc import Iterable, Sequence
from dataclasses import dataclass, field, replace
from datetime import UTC, date, datetime, time, timedelta
from typing import Protocol

from app.domain.candles import Candle, CandleSeries, Timeframe, aggregate_daily, series_of_mode
from app.domain.engine_settings import EngineSettings, MarketMode
from app.domain.instrument import Instrument
from app.services.candle_repository import CandleRepository, StoredClose
from app.services.catalogue_repository import CatalogueRepository
from app.services.chart_sources import cite, last_sessions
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


@dataclass(frozen=True, slots=True)
class TrainingHistory:
    """Un instrument et ses journées D1, pour l'entraînement d'un modèle (ADR-028 D3)."""

    instrument: Instrument
    chart: ChartCandles


@dataclass(frozen=True, slots=True)
class DailyCloses:
    """Clôtures journalières par symbole, et les sources des journées retenues."""

    closes: dict[str, dict[date, float]]
    sources: list[DataSource]
    # Codes des sources de chaque symbole : un lot de portefeuilles ne cite que les siennes
    source_codes: dict[str, set[str]] = field(default_factory=dict)


class DatedCandle(Protocol):
    """Une bougie, ou sa clôture seule, datée et rattachée à sa série."""

    @property
    def open_time(self) -> datetime: ...

    @property
    def series(self) -> CandleSeries: ...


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
            stored = self.candles.load(symbol, timeframe, [series_of_mode(settings.mode)], limit)
            chart = [ChartCandle(item.candle, item.source) for item in stored]
        else:
            daily = self._daily(symbol, settings, _daily_needed(timeframe, limit))
            chart = _aggregate(daily, timeframe)[-limit:]
        # La source de cet instrument, avec la dernière séance de ses données (EXT-242)
        sessions = last_sessions(chart, instrument.quote_route)
        return ChartCandles(
            symbol=symbol,
            timeframe=timeframe,
            candles=chart,
            sources=cite(self.sources.find_all(sessions), sessions, instrument.quote_route),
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
            *self.candles.load(symbol, Timeframe.D1, [series_of_mode(settings.mode)], needed),
        ]
        return [ChartCandle(item.candle, item.source) for item in _one_per_day(stored, needed)]

    def training_history(self, symbol: str, sessions: int, today: date) -> TrainingHistory:
        """Les journées finies du graphique D1, avec l'instrument : un modèle entraîné sur des
        journées synthétiques le sait par leur source.

        La journée en cours reste dehors : sa clôture et son volume ne sont pas définitifs.
        """
        chart = self.chart(symbol, Timeframe.D1, sessions + 1)
        instrument = self.catalogue.find_instrument(symbol)
        if instrument is None:
            raise InstrumentNotFoundError(symbol)
        finished = [item for item in chart.candles if item.candle.open_time.date() < today]
        return TrainingHistory(instrument, replace(chart, candles=finished[-sessions:]))

    def daily_closes(
        self, symbols: Sequence[str], needed: int, until: date | None = None
    ) -> DailyCloses:
        """Les clôtures du graphique D1 de plusieurs instruments, en une lecture (RSK-02, NFR-01).

        Mêmes journées que `chart` en D1 : historique, puis journées du moteur dans son mode.
        `until` : seules les clôtures d'historique d'avant ce jour (rejeu des clients de
        démonstration, ADR-017) ; les journées du moteur, plus récentes, sont alors écartées.
        """
        active = self.catalogue.active_symbols(symbols)
        unknown = next((symbol for symbol in symbols if symbol not in active), None)
        if unknown is not None:
            raise InstrumentNotFoundError(unknown)
        settings = self.simulation.engine_settings()
        if until is not None:
            before = datetime(until.year, until.month, until.day, tzinfo=UTC)
            stored = self.candles.load_daily_closes(
                symbols, CandleSeries.HISTORICAL, needed, before
            )
        else:
            stored = self.candles.load_daily_closes(
                symbols, series_of_mode(settings.mode), needed, _replay_start(settings)
            )
        by_symbol: dict[str, list[StoredClose]] = {symbol: [] for symbol in symbols}
        for item in stored:
            by_symbol[item.symbol].append(item)
        kept = {symbol: _one_per_day(items, needed) for symbol, items in by_symbol.items()}
        return DailyCloses(
            closes={
                symbol: {item.open_time.date(): item.close for item in items}
                for symbol, items in kept.items()
            },
            sources=self.sources.find_all(item.source for items in kept.values() for item in items),
            source_codes={
                symbol: {item.source for item in items} for symbol, items in kept.items()
            },
        )


def _one_per_day[Dated: DatedCandle](stored: Iterable[Dated], needed: int) -> list[Dated]:
    """Une bougie par journée, les `needed` plus récentes, dans l'ordre du temps.

    Le même jour en historique et en direct : la bougie du moteur est la plus à jour.
    """
    by_day: dict[datetime, Dated] = {}
    for item in stored:
        known = by_day.get(item.open_time)
        if known is None or item.series is not CandleSeries.HISTORICAL:
            by_day[item.open_time] = item
    return sorted(by_day.values(), key=lambda item: item.open_time)[-needed:]


def _replay_start(settings: EngineSettings) -> datetime | None:
    if settings.mode is not MarketMode.HISTORICAL_REPLAY or settings.replay_start_date is None:
        return None
    return datetime.combine(settings.replay_start_date, time(0), tzinfo=UTC)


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
