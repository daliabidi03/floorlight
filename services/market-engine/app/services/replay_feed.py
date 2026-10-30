"""Fil du mode Rejeu historique (ADR-007 D11) : l'historique journalier rejoué en accéléré.

Même rôle que `PriceFeed` (aucune entrée-sortie) : à chaque tick, l'horloge virtuelle avance ;
chaque instrument en séance à cet instant virtuel prend le prix de sa journée réelle à cet
avancement (F-MKT-15). Les bougies sont datées de l'instant virtuel (série REPLAY).
"""

import bisect
import zlib
from collections.abc import Callable, Mapping, Sequence
from dataclasses import dataclass
from datetime import date, datetime, timedelta
from decimal import Decimal

import numpy as np

from app.domain.candles import Candle, CandleAggregator, Timeframe, trading_date
from app.domain.engine_settings import EngineSettings, MarketMode
from app.domain.instrument import Instrument, Market
from app.domain.quote import DataSource, Quote, SessionStatistics, round_to_tick
from app.domain.replay import (
    ReplayClock,
    day_progress,
    intraday_path,
    next_opening,
    price_at,
    session_close,
)
from app.services.price_feed import FeedStatus, ReplayStatus

# Graine des chemins dans la journée : la même journée donne toujours le même chemin.
REPLAY_SEED = 1987
REPLAY_SOURCE = DataSource.HISTORICAL_REPLAY
# La bougie de clôture est datée de la dernière seconde de séance (pas après la fermeture)
LAST_SESSION_INSTANT = timedelta(seconds=1)


# Historique par fenêtres (ADR-016 D11) : la suite est lue 7 jours avant la fin de la fenêtre,
# 30 jours à la fois ; les journées rejouées depuis plus de 14 jours sont oubliées
LOAD_AHEAD = timedelta(days=7)
WINDOW = timedelta(days=30)
KEEP_BEHIND = timedelta(days=14)

HistoryLoader = Callable[[date, date], Mapping[str, Mapping[date, Candle]]]


@dataclass(frozen=True, slots=True)
class HistoryWindows:
    """Lecture de l'historique par fenêtres de journées, au lieu de tout l'historique d'un coup.

    Plus de 1 000 instruments depuis 2007 : près de 2 millions de bougies en mémoire, et plus de
    10 secondes pour passer en Rejeu sur la CI. `loaded_until` : dernière journée déjà fournie ;
    `last_days` : dernière journée d'historique de chaque instrument (fin du rejeu).
    """

    load: HistoryLoader
    loaded_until: date
    last_days: Mapping[str, date]


class ReplayFeed:
    def __init__(
        self,
        instruments: Sequence[Instrument],
        markets: Mapping[str, Market],
        settings: EngineSettings,
        history: Mapping[str, Mapping[date, Candle]],
        clock: ReplayClock,
        is_session_schedule_enforced: bool | None = None,
        windows: HistoryWindows | None = None,
    ) -> None:
        self.instruments = {instrument.symbol: instrument for instrument in instruments}
        self.markets = markets
        self.settings = settings
        # Sans fenêtres, `history` est tout l'historique rejoué ; avec, sa première fenêtre
        self.history = {symbol: dict(days) for symbol, days in history.items()}
        self.days = {symbol: sorted(days) for symbol, days in self.history.items()}
        self._windows = windows
        self._loaded_until = None if windows is None else windows.loaded_until
        self.clock = clock
        # Les journées d'avant le départ sont de l'historique connu : elles ne sont pas rejouées.
        self.first_day = settings.replay_start_date or clock.virtual_anchor.date()
        self.session_hours_override = is_session_schedule_enforced
        self.candles = CandleAggregator()
        self.is_finished = False
        self.simulated_at = clock.virtual_anchor
        self._end = self._end_of_history()
        self._paths: dict[tuple[str, date], list[float]] = {}
        self._volumes: dict[str, tuple[date, int]] = {}
        # Dernier avancement publié de chaque instrument : (journée, part de la séance écoulée)
        self._progress: dict[str, tuple[date, float]] = {}
        self._sequences: dict[str, int] = {}

    @property
    def is_session_schedule_enforced(self) -> bool:
        if self.session_hours_override is not None:
            return self.session_hours_override
        return self.settings.is_session_schedule_enforced

    def candle_source(self, symbol: str) -> str:
        return REPLAY_SOURCE.value

    def status(self, now: datetime) -> FeedStatus:
        start_date = self.settings.replay_start_date or self.clock.virtual_anchor.date()
        return FeedStatus(
            mode=MarketMode.HISTORICAL_REPLAY,
            source=REPLAY_SOURCE,
            is_session_schedule_enforced=self.is_session_schedule_enforced,
            tick_interval_ms=self.settings.tick_interval_ms,
            settings_version=self.settings.version,
            heartbeat_at=now,
            replay=ReplayStatus(
                simulated_at=self.simulated_at,
                speed=self.settings.replay_speed,
                start_date=start_date,
                is_finished=self.is_finished,
            ),
        )

    def initial_quotes(self, now: datetime) -> list[Quote]:
        """Au démarrage du rejeu : chaque instrument à son dernier prix connu à l'instant virtuel
        (en séance, son prix du moment ; sinon la dernière clôture, jamais un prix à venir)."""
        virtual = self._advance(now)
        quotes = []
        for symbol in self.instruments:
            quote = self._quote(symbol, virtual, now) or self._last_known_quote(
                symbol, virtual, now
            )
            if quote is not None:
                quotes.append(quote)
        return quotes

    def tick(self, now: datetime) -> list[Quote]:
        """Un pas : la clôture des séances finies depuis le pas précédent, puis les prix actuels."""
        virtual = self._advance(now)
        quotes = []
        for symbol in self.instruments:
            closing = self._closing_quote(symbol, virtual, now)
            if closing is not None:
                quotes.append(closing)
            current = None if self.is_finished else self._quote(symbol, virtual, now)
            if current is not None:
                quotes.append(current)
        return quotes

    def pending_candles(self) -> list[tuple[str, Timeframe, Candle, int]]:
        return self.candles.pending()

    def mark_candles_saved(self, saved: list[tuple[str, Timeframe, Candle, int]]) -> None:
        self.candles.mark_saved(saved)

    def _advance(self, now: datetime) -> datetime:
        """Avance l'horloge virtuelle ; saute les périodes où toutes les places sont fermées."""
        virtual = self.clock.virtual_now(now)
        if virtual >= self._end:
            virtual = self._end
            self.is_finished = True
            self.clock.jump_to(virtual, now)
        elif self.is_session_schedule_enforced and not self._is_any_market_open(virtual):
            virtual = next_opening([market.schedule for market in self.markets.values()], virtual)
            self.clock.jump_to(virtual, now)
        self.simulated_at = virtual
        self._extend_history(virtual.date())
        return virtual

    def _extend_history(self, virtual_day: date) -> None:
        """Lit les fenêtres suivantes à l'approche de la fin de celle en mémoire, oublie les
        journées rejouées depuis longtemps (ADR-016 D11)."""
        if self._windows is None or self._loaded_until is None:
            return
        last_day = max(self._windows.last_days.values(), default=self._loaded_until)
        if virtual_day + LOAD_AHEAD < self._loaded_until or self._loaded_until >= last_day:
            return
        while virtual_day + LOAD_AHEAD >= self._loaded_until and self._loaded_until < last_day:
            first = self._loaded_until + timedelta(days=1)
            last = first + WINDOW - timedelta(days=1)
            for symbol, by_day in self._windows.load(first, last).items():
                self.history.setdefault(symbol, {}).update(by_day)
            self._loaded_until = last
        forget_before = virtual_day - KEEP_BEHIND
        self.history = {
            symbol: {day: candle for day, candle in by_day.items() if day >= forget_before}
            for symbol, by_day in self.history.items()
        }
        self.days = {symbol: sorted(by_day) for symbol, by_day in self.history.items()}

    def _is_any_market_open(self, at: datetime) -> bool:
        return any(market.schedule.is_open_at(at) for market in self.markets.values())

    def _end_of_history(self) -> datetime:
        """Fin de la dernière journée d'historique (le rejeu s'y arrête)."""
        last_days = (
            {symbol: days[-1] for symbol, days in self.days.items() if days}
            if self._windows is None
            else self._windows.last_days
        )
        ends = []
        for symbol, day in last_days.items():
            if symbol in self.instruments:
                schedule = self.markets[self.instruments[symbol].market_code].schedule
                ends.append(schedule.trading_day_bounds(day)[1])
        return max(ends, default=self.clock.virtual_anchor)

    def _quote(self, symbol: str, virtual: datetime, now: datetime) -> Quote | None:
        """Prix du moment, si la place de l'instrument est en séance à l'instant virtuel."""
        instrument = self.instruments[symbol]
        schedule = self.markets[instrument.market_code].schedule
        day = trading_date(virtual, schedule.timezone, schedule.trading_day_starts_at)
        candle = self.history.get(symbol, {}).get(day)
        if candle is None or day < self.first_day:
            return None
        enforced = self.is_session_schedule_enforced
        if enforced and not schedule.is_open_at(virtual):
            return None
        start, end = schedule.trading_day_bounds(day)
        progress = day_progress(schedule, start, end, virtual, enforced)
        if progress is None:
            return None
        path = self._path(symbol, day, candle)
        position = min(len(path) - 1, int(progress * (len(path) - 1)))
        tick_size = instrument.tick_size
        price = round_to_tick(price_at(path, progress), tick_size)
        volume = round(candle.volume * min(1.0, max(0.0, progress)))
        session = SessionStatistics(
            previous_close=self._previous_close(symbol, day, candle),
            open=candle.open,
            high=max(round_to_tick(max(path[: position + 1]), tick_size), price),
            low=min(round_to_tick(min(path[: position + 1]), tick_size), price),
            volume=volume,
        )
        self.candles.add(
            symbol,
            virtual,
            price,
            self._volume_added(symbol, day, volume),
            schedule.timezone,
            schedule.trading_day_starts_at,
        )
        self._progress[symbol] = (day, min(1.0, progress))
        return self._new_quote(symbol, price, session, now, virtual)

    def _closing_quote(self, symbol: str, virtual: datetime, now: datetime) -> Quote | None:
        """La clôture réelle, publiée quand une séance s'est finie entre deux pas.

        À grande vitesse, un pas couvre plusieurs minutes : sans elle, le dernier prix publié de
        la journée ne serait pas sa clôture.
        """
        known = self._progress.get(symbol)
        if known is None or known[1] >= 1:
            return None
        day = known[0]
        closes_at = self._session_close(symbol, day)
        if closes_at is None or virtual < closes_at:
            return None
        candle = self.history[symbol][day]
        schedule = self.markets[self.instruments[symbol].market_code].schedule
        session = SessionStatistics(
            previous_close=self._previous_close(symbol, day, candle),
            open=candle.open,
            high=candle.high,
            low=candle.low,
            volume=candle.volume,
        )
        last_open_instant = closes_at - LAST_SESSION_INSTANT
        self.candles.add(
            symbol,
            last_open_instant,
            candle.close,
            self._volume_added(symbol, day, candle.volume),
            schedule.timezone,
            schedule.trading_day_starts_at,
        )
        self._progress[symbol] = (day, 1.0)
        return self._new_quote(symbol, candle.close, session, now, last_open_instant)

    def _session_close(self, symbol: str, day: date) -> datetime | None:
        schedule = self.markets[self.instruments[symbol].market_code].schedule
        start, end = schedule.trading_day_bounds(day)
        if not self.is_session_schedule_enforced:
            return end
        return session_close(schedule, start, end)

    def _last_known_quote(self, symbol: str, virtual: datetime, now: datetime) -> Quote | None:
        """Place fermée : la clôture du jour si sa séance est finie, sinon celle de la veille."""
        schedule = self.markets[self.instruments[symbol].market_code].schedule
        day = trading_date(virtual, schedule.timezone, schedule.trading_day_starts_at)
        today = self.history.get(symbol, {}).get(day)
        closes_at = None if today is None else self._session_close(symbol, day)
        if today is not None and closes_at is not None and virtual >= closes_at:
            self._progress[symbol] = (day, 1.0)
            return self._new_quote(
                symbol,
                today.close,
                SessionStatistics.opening(today.close, today.close, 0),
                now,
                closes_at - LAST_SESSION_INSTANT,
            )
        days = self.days.get(symbol, [])
        index = bisect.bisect_left(days, day) - 1
        if index < 0:
            return None
        close = self.history[symbol][days[index]].close
        previous_close_at = self._session_close(symbol, days[index])
        return self._new_quote(
            symbol,
            close,
            SessionStatistics.opening(close, close, 0),
            now,
            virtual if previous_close_at is None else previous_close_at - LAST_SESSION_INSTANT,
        )

    def _new_quote(
        self,
        symbol: str,
        price: Decimal,
        session: SessionStatistics,
        now: datetime,
        virtual: datetime,
    ) -> Quote:
        """`now` : heure de publication ; `virtual` : instant rejoué du prix (sa bougie)."""
        sequence = self._sequences.get(symbol, 0) + 1
        self._sequences[symbol] = sequence
        return Quote(
            symbol=symbol,
            price=price,
            session=session,
            sequence=sequence,
            generated_at=now,
            source=REPLAY_SOURCE,
            quoted_at=virtual,
        )

    def _previous_close(self, symbol: str, day: date, candle: Candle) -> Decimal:
        days = self.days[symbol]
        index = bisect.bisect_left(days, day) - 1
        return self.history[symbol][days[index]].close if index >= 0 else candle.open

    def _volume_added(self, symbol: str, day: date, volume: int) -> int:
        known_day, known_volume = self._volumes.get(symbol, (day, 0))
        added = volume - known_volume if known_day == day else volume
        self._volumes[symbol] = (day, volume)
        return max(0, added)

    def _path(self, symbol: str, day: date, candle: Candle) -> list[float]:
        key = (symbol, day)
        if key not in self._paths:
            random = np.random.default_rng(
                [REPLAY_SEED, zlib.crc32(symbol.encode()), day.toordinal()]
            )
            self._paths = {k: v for k, v in self._paths.items() if k[0] != symbol}
            self._paths[key] = intraday_path(
                float(candle.open),
                float(candle.high),
                float(candle.low),
                float(candle.close),
                random,
            )
        return self._paths[key]
