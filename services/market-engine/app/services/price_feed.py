"""Fil des prix : à chaque tick, nouveaux prix → cotations arrondies au pas, avec la séance.

Aucune entrée-sortie ici (ni Redis ni base) : le worker appelle `tick()` puis publie ce qu'il
reçoit. Le fil peut ainsi être testé tick par tick, avec une horloge et un hasard fixés.
"""

from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from datetime import date, datetime
from decimal import Decimal

import numpy as np

from app.domain.candles import Candle, CandleAggregator, Timeframe
from app.domain.engine_settings import EngineSettings, MarketMode
from app.domain.instrument import Instrument, Market
from app.domain.market_simulator import MarketSimulator
from app.domain.provider_health import FallbackReason
from app.domain.quote import DataSource, Quote, SessionStatistics, round_to_tick, tick_volume
from app.domain.quote_route import PROVIDER_NAMES, QuoteProvider

SOURCE_OF_MODE = {
    MarketMode.SIMULATED: DataSource.SIMULATED,
    MarketMode.HISTORICAL_REPLAY: DataSource.HISTORICAL_REPLAY,
    MarketMode.REAL_DELAYED: DataSource.REAL_DELAYED,
}


def iso_utc(moment: datetime) -> str:
    """« 2026-10-27T14:00:00Z » : l'horodatage des messages publiés."""
    return moment.isoformat().replace("+00:00", "Z")


@dataclass(frozen=True, slots=True)
class ReplayStatus:
    """Horloge du mode Rejeu : où en est le passé rejoué (ADR-007 D11)."""

    simulated_at: datetime
    speed: int
    start_date: date
    is_finished: bool

    def to_message(self) -> dict[str, object]:
        return {
            "simulatedAt": iso_utc(self.simulated_at),
            "speed": self.speed,
            "startDate": self.start_date.isoformat(),
            "isFinished": self.is_finished,
        }


@dataclass(frozen=True, slots=True)
class ProviderStatus:
    """Où en est un fournisseur : publié avec l'état du fil, affiché par l'interface."""

    provider: QuoteProvider
    last_success_at: datetime | None
    fallback_reason: FallbackReason | None
    fallback_since: datetime | None
    retry_at: datetime | None
    # Instruments qu'il couvre, et combien ont aujourd'hui un vrai cours (EXT-57)
    instruments: int = 0
    real_prices: int = 0
    # Symboles qu'il dit ne pas connaître (HTTP 404), dans l'ordre alphabétique (EXT-59)
    not_found: tuple[str, ...] = ()

    def to_message(self) -> dict[str, object]:
        def moment(value: datetime | None) -> str | None:
            return None if value is None else iso_utc(value)

        return {
            "provider": self.provider.value,
            "name": PROVIDER_NAMES[self.provider],
            "lastSuccessAt": moment(self.last_success_at),
            "fallbackReason": None if self.fallback_reason is None else self.fallback_reason.value,
            "fallbackSince": moment(self.fallback_since),
            "retryAt": moment(self.retry_at),
            "instruments": self.instruments,
            "realPrices": self.real_prices,
            "notFound": list(self.not_found),
        }


@dataclass(frozen=True, slots=True)
class RealDelayedStatus:
    """État de chaque fournisseur du mode Réel différé (ADR-010)."""

    providers: tuple[ProviderStatus, ...]

    def to_message(self) -> dict[str, object]:
        return {"providers": [provider.to_message() for provider in self.providers]}


@dataclass(frozen=True, slots=True)
class FeedStatus:
    """État du fil, publié régulièrement (battement de cœur) et à chaque changement de réglage."""

    mode: MarketMode
    source: DataSource
    is_session_schedule_enforced: bool
    tick_interval_ms: int
    settings_version: int
    heartbeat_at: datetime
    replay: ReplayStatus | None = None
    real_delayed: RealDelayedStatus | None = None

    def to_message(self) -> dict[str, object]:
        return {
            "schemaVersion": 1,
            "mode": self.mode.value,
            "source": self.source.value,
            "isSessionScheduleEnforced": self.is_session_schedule_enforced,
            "tickIntervalMs": self.tick_interval_ms,
            "settingsVersion": self.settings_version,
            "heartbeatAt": iso_utc(self.heartbeat_at),
            "replay": None if self.replay is None else self.replay.to_message(),
            "realDelayed": None if self.real_delayed is None else self.real_delayed.to_message(),
        }


@dataclass(slots=True)
class _InstrumentSession:
    key: datetime | date
    statistics: SessionStatistics
    last_price: float
    sequence: int


class PriceFeed:
    def __init__(
        self,
        simulator: MarketSimulator,
        instruments: Sequence[Instrument],
        markets: Mapping[str, Market],
        settings: EngineSettings,
        latest_quotes: Mapping[str, Quote],
        average_daily_volumes: Mapping[str, float],
        random: np.random.Generator,
        is_session_schedule_enforced: bool | None = None,
    ) -> None:
        self.simulator = simulator
        self.average_daily_volumes = dict(average_daily_volumes)
        self.instruments = {instrument.symbol: instrument for instrument in instruments}
        self.markets = markets
        self.settings = settings
        self.latest_quotes = dict(latest_quotes)
        self.random = random
        # Imposé par la configuration (variable MARKET_SESSION_HOURS) : prime sur le réglage
        self.session_hours_override = is_session_schedule_enforced
        self._sessions: dict[str, _InstrumentSession] = {}
        # État et séance de chaque place, calculés une fois par instant et par place, pas une fois
        # par instrument : 30 places pour plus de 1 000 instruments (ADR-016 D10). Vidés à chaque
        # tick : ils ne gardent que les instants du tick en cours.
        self._open_by_market: dict[tuple[str, datetime], bool] = {}
        self._session_key_by_market: dict[tuple[str, datetime], datetime | date] = {}
        # Durée moyenne d'une séance de chaque place : fixe tant que le fil tourne
        self._session_seconds_by_market: dict[str, float] = {}
        self._last_tick_at: datetime | None = None
        self.candles = CandleAggregator()

    @property
    def is_session_schedule_enforced(self) -> bool:
        if self.session_hours_override is not None:
            return self.session_hours_override
        return self.settings.is_session_schedule_enforced

    def is_open(self, symbol: str, now: datetime) -> bool:
        if not self.is_session_schedule_enforced:
            return True
        code = self.instruments[symbol].market_code
        key = (code, now)
        is_open = self._open_by_market.get(key)
        if is_open is None:
            is_open = self.markets[code].schedule.is_open_at(now)
            self._open_by_market[key] = is_open
        return is_open

    def candle_source(self, symbol: str) -> str:
        """Source enregistrée avec les bougies du fil (table data_sources) : le mode des données."""
        return SOURCE_OF_MODE[self.settings.mode].value

    def status(self, now: datetime) -> FeedStatus:
        return FeedStatus(
            mode=self.settings.mode,
            source=SOURCE_OF_MODE[self.settings.mode],
            is_session_schedule_enforced=self.is_session_schedule_enforced,
            tick_interval_ms=self.settings.tick_interval_ms,
            settings_version=self.settings.version,
            heartbeat_at=now,
        )

    def initial_quotes(self, now: datetime) -> list[Quote]:
        """Au démarrage : une cotation pour chaque instrument encore jamais publié.

        Un instrument dont la place est fermée a ainsi un dernier prix connu dès le premier
        affichage (le prix de référence, ou la courbe des taux pour une obligation). Il ne bouge
        qu'à l'ouverture de sa place.
        """
        quotes = []
        for symbol, instrument in self.instruments.items():
            if symbol in self.latest_quotes:
                continue
            price = (
                self.simulator.bond_price(symbol, now)
                if symbol not in self.simulator.prices
                else self.simulator.prices[symbol]
            )
            rounded = round_to_tick(price, instrument.tick_size)
            quote = Quote(
                symbol=symbol,
                price=rounded,
                session=SessionStatistics.opening(rounded, rounded, 0),
                sequence=0,
                generated_at=now,
                source=SOURCE_OF_MODE[self.settings.mode],
            )
            self.latest_quotes[symbol] = quote
            quotes.append(quote)
        return quotes

    def tick(self, now: datetime) -> list[Quote]:
        """Un pas du marché : les cotations des instruments en séance qui ont bougé."""
        elapsed = (
            self.settings.tick_interval_seconds
            if self._last_tick_at is None
            else (now - self._last_tick_at).total_seconds()
        )
        self._last_tick_at = now
        self._open_by_market.clear()
        self._session_key_by_market.clear()
        if elapsed <= 0:
            return []
        moved = self.simulator.step(now, elapsed, lambda symbol: self.is_open(symbol, now))
        return [self._quote(symbol, price, now, elapsed) for symbol, price in moved.items()]

    def _quote(self, symbol: str, price: float, now: datetime, elapsed: float) -> Quote:
        instrument = self.instruments[symbol]
        rounded = round_to_tick(price, instrument.tick_size)
        volume = self._volume(instrument, elapsed)
        session = self._session(symbol, now, rounded, volume)
        session.last_price = price
        session.sequence += 1
        quote = Quote(
            symbol=symbol,
            price=rounded,
            session=session.statistics,
            sequence=session.sequence,
            generated_at=now,
            source=SOURCE_OF_MODE[self.settings.mode],
        )
        self.latest_quotes[symbol] = quote
        schedule = self.markets[instrument.market_code].schedule
        self.candles.add(
            symbol, now, rounded, volume, schedule.timezone, schedule.trading_day_starts_at
        )
        return quote

    def pending_candles(self) -> list[tuple[str, Timeframe, Candle, int]]:
        """Bougies modifiées depuis le dernier enregistrement (le worker les enregistre)."""
        return self.candles.pending()

    def mark_candles_saved(self, saved: list[tuple[str, Timeframe, Candle, int]]) -> None:
        self.candles.mark_saved(saved)

    def _session(
        self, symbol: str, now: datetime, price: Decimal, volume: int
    ) -> _InstrumentSession:
        key = self._session_key(symbol, now)
        current = self._sessions.get(symbol)
        if current is not None and current.key == key:
            current.statistics = current.statistics.after(price, volume)
            return current
        latest = self.latest_quotes.get(symbol)
        is_same_session = (
            latest is not None and self._session_key(symbol, latest.generated_at) == key
        )
        if latest is not None and is_same_session:
            statistics = latest.session.after(price, volume)
        else:
            previous_close = latest.price if latest is not None else price
            statistics = SessionStatistics.opening(previous_close, price, volume)
        sequence = latest.sequence if latest is not None else 0
        started = _InstrumentSession(key, statistics, float(price), sequence)
        self._sessions[symbol] = started
        return started

    def _session_key(self, symbol: str, at: datetime) -> datetime | date:
        """Séance en cours : son heure d'ouverture, ou le jour UTC si les horaires sont ignorés."""
        if not self.is_session_schedule_enforced:
            return at.date()
        code = self.instruments[symbol].market_code
        cached = self._session_key_by_market.get((code, at))
        if cached is not None:
            return cached
        session = self.markets[code].schedule.session_containing(at)
        key = session.opens_at if session is not None else at.date()
        self._session_key_by_market[(code, at)] = key
        return key

    def _volume(self, instrument: Instrument, elapsed: float) -> int:
        average = self.average_daily_volumes.get(instrument.symbol, 0.0)
        code = instrument.market_code
        session_seconds = self._session_seconds_by_market.get(code)
        if session_seconds is None:
            session_seconds = self.markets[code].schedule.average_session_seconds()
            self._session_seconds_by_market[code] = session_seconds
        return tick_volume(average, session_seconds, elapsed, float(self.random.standard_normal()))
