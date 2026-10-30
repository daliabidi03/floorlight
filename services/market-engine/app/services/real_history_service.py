"""Historique réel des instruments négociables, pour les clients de démonstration (ADR-017)."""

from dataclasses import dataclass
from datetime import date, datetime, timedelta

from app.domain.candles import Candle
from app.domain.instrument import AssetClass, Instrument, Market
from app.domain.real_history import covered_symbols
from app.domain.replay import next_opening
from app.domain.trading_session import WeeklySchedule
from app.services.candle_repository import CandleRepository
from app.services.catalogue_repository import CatalogueRepository
from app.services.data_source_repository import DataSource, DataSourceRepository


@dataclass(frozen=True, slots=True)
class RealSession:
    """Une séance réelle : sa bougie, sa source, son ouverture et sa clôture (UTC)."""

    candle: Candle
    source: str
    opens_at: datetime
    closes_at: datetime


@dataclass(frozen=True, slots=True)
class RealDailyHistory:
    """Un instrument négociable et ses séances réelles de la période."""

    instrument: Instrument
    sessions: list[RealSession]


@dataclass(frozen=True, slots=True)
class RealHistory:
    instruments: list[RealDailyHistory]
    sources: list[DataSource]


class RealHistoryService:
    def __init__(
        self,
        candles: CandleRepository,
        catalogue: CatalogueRepository,
        sources: DataSourceRepository,
    ) -> None:
        self.candles = candles
        self.catalogue = catalogue
        self.sources = sources

    def daily_between(self, first_day: date, last_day: date) -> RealHistory:
        """Les instruments actifs et négociables couverts par un historique réel sur la période
        (`domain/real_history.py`), dans l'ordre du catalogue."""
        tradable = {
            instrument.symbol: instrument
            for instrument in self.catalogue.list_instruments()
            if instrument.asset_class is not AssetClass.INDEX
        }
        by_symbol: dict[str, list[tuple[Candle, str]]] = {}
        for stored in self.candles.load_real_daily(first_day, last_day):
            if stored.symbol in tradable:
                by_symbol.setdefault(stored.symbol, []).append((stored.candle, stored.source))
        markets = {market.code: market for market in self.catalogue.list_markets()}
        period = [
            first_day + timedelta(days=offset) for offset in range((last_day - first_day).days + 1)
        ]
        covered = covered_symbols(
            {
                symbol: {candle.open_time.date() for candle, _ in days}
                for symbol, days in by_symbol.items()
            },
            {
                symbol: _sessions(markets[tradable[symbol].market_code], period)
                for symbol in by_symbol
            },
        )
        kept = []
        for symbol, instrument in tradable.items():
            if symbol not in covered:
                continue
            schedule = markets[instrument.market_code].schedule
            sessions = []
            for candle, source in by_symbol[symbol]:
                bounds = session_bounds(schedule, candle.open_time.date())
                if bounds is not None:
                    sessions.append(RealSession(candle, source, *bounds))
            kept.append(RealDailyHistory(instrument, sessions))
        codes = {session.source for item in kept for session in item.sessions}
        return RealHistory(kept, self.sources.find_all(codes))


def _sessions(market: Market, period: list[date]) -> set[date]:
    """Les journées de la période où le calendrier de la place prévoit une séance."""
    schedule = market.schedule
    return {
        day
        for day in period
        if schedule.open_seconds_between(*schedule.trading_day_bounds(day)) > 0
    }


def session_bounds(schedule: WeeklySchedule, day: date) -> tuple[datetime, datetime] | None:
    """Première ouverture et dernière clôture de la journée de bourse `day` (pause de midi
    comprise) ; aucune si la place ne cote pas ce jour-là."""
    start, end = schedule.trading_day_bounds(day)
    opens = start if schedule.is_open_at(start) else next_opening([schedule], start)
    if opens >= end:
        return None
    closes = schedule.current_or_next_close(opens)
    following = next_opening([schedule], closes)
    while following < end:
        closes = schedule.current_or_next_close(following)
        following = next_opening([schedule], closes)
    return opens, min(closes, end)
