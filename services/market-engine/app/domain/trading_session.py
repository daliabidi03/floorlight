"""Horaires de séance d'une place de cotation et état du marché à un instant donné (TRD-01).

Chaque séance est écrite dans l'heure locale de la place (fuseau IANA, ex. America/New_York) :
les changements d'heure d'été sont calculés par `zoneinfo`, jamais à la main. Les jours fériés
et les séances écourtées viennent du calendrier de la place quand une source le donne (étape B).
"""

from collections.abc import Mapping
from dataclasses import dataclass, field
from datetime import UTC, date, datetime, time, timedelta
from enum import IntEnum, StrEnum
from typing import Self
from zoneinfo import ZoneInfo

# Une semaine boursière compte 5 jours ; une année, 252 séances (CLAUDE.md §9).
TRADING_DAYS_PER_WEEK = 5
TRADING_DAYS_PER_YEAR = 252
SECONDS_PER_MINUTE = 60
DAYS_PER_WEEK = 7


class SessionState(StrEnum):
    """État d'un marché : pré-ouverture (ordres acceptés, pas d'échange), séance, clôture."""

    PRE_OPEN = "PRE_OPEN"
    OPEN = "OPEN"
    CLOSED = "CLOSED"


class Weekday(IntEnum):
    """Jours de la semaine, numérotés comme `date.weekday()` (lundi = 0)."""

    MON = 0
    TUE = 1
    WED = 2
    THU = 3
    FRI = 4
    SAT = 5
    SUN = 6


@dataclass(frozen=True, slots=True)
class WeeklyTime:
    """Un jour de la semaine et une heure locale, ex. « MON 09:30 »."""

    weekday: Weekday
    at: time

    @classmethod
    def parse(cls, text: str) -> Self:
        """Lit « MON 09:30 » ; lève ValueError si le texte est mal formé."""
        day, _, clock = text.strip().partition(" ")
        if day not in Weekday.__members__:
            raise ValueError(f"jour inconnu : {day!r} (attendu : MON, TUE… SUN)")
        return cls(Weekday[day], time.fromisoformat(clock))

    def __str__(self) -> str:
        return f"{self.weekday.name} {self.at.strftime('%H:%M')}"


@dataclass(frozen=True, slots=True)
class SessionWindow:
    """Une séance : ouverture et clôture en heure locale, avec une éventuelle pré-ouverture.

    La clôture peut tomber un autre jour que l'ouverture (ex. CME : dimanche 17:00 → lundi 16:00).
    """

    opens: WeeklyTime
    closes: WeeklyTime
    pre_open_minutes: int = 0

    def __post_init__(self) -> None:
        if self.pre_open_minutes < 0:
            raise ValueError("la pré-ouverture ne peut pas être négative")

    def days_until_close(self) -> int:
        """Nombre de jours entre le jour d'ouverture et le jour de clôture (0 à 7)."""
        days = (self.closes.weekday - self.opens.weekday) % DAYS_PER_WEEK
        if days == 0 and self.closes.at <= self.opens.at:
            return DAYS_PER_WEEK
        return days


@dataclass(frozen=True, slots=True)
class SessionInterval:
    """Une séance réelle, datée, en UTC."""

    pre_opens_at: datetime
    opens_at: datetime
    closes_at: datetime


@dataclass(frozen=True, slots=True)
class CalendarDay:
    """Un jour hors de l'ordinaire : férié (`closes_at` vide) ou séance écourtée."""

    day: date
    closes_at: time | None

    @property
    def is_closed(self) -> bool:
        return self.closes_at is None


@dataclass(frozen=True, slots=True)
class MarketStatus:
    """État d'un marché à un instant, et le prochain changement d'état (en UTC)."""

    state: SessionState
    next_change_at: datetime
    next_state: SessionState


@dataclass(frozen=True, slots=True)
class WeeklySchedule:
    """Horaires hebdomadaires d'une place de cotation.

    `trading_day_starts_at` : heure locale à laquelle commence une journée de bourse (minuit,
    ou 17:00 sur le Forex et le CME, où un prix de dimanche soir compte pour lundi).

    `closed_dates` : jours fériés, en date locale ; `early_closes` : séances écourtées et leur
    heure de clôture locale. Une séance appartient au jour où elle se termine (la séance du CME
    du jeudi 17:00 au vendredi 16:00 est celle du vendredi).
    """

    timezone: ZoneInfo
    windows: tuple[SessionWindow, ...]
    trading_day_starts_at: time = time(0)
    closed_dates: frozenset[date] = frozenset()
    early_closes: Mapping[date, time] = field(default_factory=dict)

    def __post_init__(self) -> None:
        if not self.windows:
            raise ValueError("une place de cotation a au moins une séance par semaine")
        both = self.closed_dates & set(self.early_closes)
        if both:
            raise ValueError(
                f"un jour ne peut pas être fermé et écourté à la fois : {sorted(both)}"
            )

    def intervals_around(self, at: datetime) -> list[SessionInterval]:
        """Séances datées de la semaine précédente à deux semaines plus tard, triées."""
        _require_aware(at)
        local_day = at.astimezone(self.timezone).date()
        monday = local_day - timedelta(days=local_day.weekday())
        intervals = [
            self._interval(window, monday + timedelta(weeks=week_offset))
            for week_offset in (-1, 0, 1, 2)
            for window in self.windows
        ]
        dated = (self._with_calendar(interval) for interval in intervals)
        return sorted(
            (interval for interval in dated if interval is not None),
            key=lambda interval: interval.opens_at,
        )

    def calendar_days_between(self, start: date, end: date) -> list[CalendarDay]:
        """Jours fériés et séances écourtées du calendrier entre deux dates locales, incluses."""
        closed = [CalendarDay(day, None) for day in self.closed_dates if start <= day <= end]
        early = [
            CalendarDay(day, closes_at)
            for day, closes_at in self.early_closes.items()
            if start <= day <= end
        ]
        return sorted([*closed, *early], key=lambda calendar_day: calendar_day.day)

    def _closing_day(self, interval: SessionInterval) -> date:
        return interval.closes_at.astimezone(self.timezone).date()

    def _with_calendar(self, interval: SessionInterval) -> SessionInterval | None:
        """La séance telle que le calendrier la prévoit : aucune un jour férié ; un jour écourté,
        elle se termine plus tôt, et la séance de l'après-midi disparaît si la clôture anticipée
        tombe avant son ouverture (ex. Hong Kong : clôture à 12:00, pas de séance à 13:00)."""
        closing_day = self._closing_day(interval)
        if closing_day in self.closed_dates:
            return None
        early_close = self.early_closes.get(closing_day)
        if early_close is None:
            return interval
        closes_at = min(_to_utc(closing_day, early_close, self.timezone), interval.closes_at)
        if closes_at <= interval.opens_at:
            return None
        return SessionInterval(interval.pre_opens_at, interval.opens_at, closes_at)

    def status_at(self, at: datetime) -> MarketStatus:
        """État du marché à l'instant `at` (avec fuseau) et prochain changement."""
        intervals = self.intervals_around(at)
        if any(interval.opens_at <= at < interval.closes_at for interval in intervals):
            state = SessionState.OPEN
        elif any(interval.pre_opens_at <= at < interval.opens_at for interval in intervals):
            state = SessionState.PRE_OPEN
        else:
            state = SessionState.CLOSED
        next_change_at, next_state = min(
            (moment, new_state)
            for interval in intervals
            for moment, new_state in _boundaries(interval)
            if moment > at
        )
        return MarketStatus(state, next_change_at, next_state)

    def is_open_at(self, at: datetime) -> bool:
        return self.status_at(at).state is SessionState.OPEN

    def current_or_next_close(self, at: datetime) -> datetime:
        """Clôture de la journée de bourse en cours, ou de la prochaine si la place est fermée :
        c'est là qu'expire un ordre « jour » (ADR-012 D4). Une pause de midi ne la termine pas :
        à Tokyo, la clôture est celle de l'après-midi."""
        intervals = self.intervals_around(at)
        upcoming = next((interval for interval in intervals if interval.closes_at > at), None)
        if upcoming is None:
            raise ValueError(f"aucune séance dans les deux semaines qui suivent {at.isoformat()}")
        day = self._closing_day(upcoming)
        return max(
            interval.closes_at for interval in intervals if self._closing_day(interval) == day
        )

    def session_containing(self, at: datetime) -> SessionInterval | None:
        """Séance en cours à l'instant `at`, ou None si le marché n'est pas en séance."""
        return next(
            (
                interval
                for interval in self.intervals_around(at)
                if interval.opens_at <= at < interval.closes_at
            ),
            None,
        )

    def trading_day_bounds(self, day: date) -> tuple[datetime, datetime]:
        """Début et fin (UTC) de la journée de bourse `day`, dans le fuseau de la place.

        De minuit à minuit ; sur le Forex et le CME, de 17:00 la veille à 17:00 (même règle que
        `candles.trading_date`).
        """
        first_day = day if self.trading_day_starts_at == time(0) else day - timedelta(days=1)
        start = _to_utc(first_day, self.trading_day_starts_at, self.timezone)
        end = _to_utc(first_day + timedelta(days=1), self.trading_day_starts_at, self.timezone)
        return start, end

    def open_seconds_between(self, start: datetime, end: datetime) -> float:
        """Secondes de séance entre deux instants (une semaine d'écart au plus).

        La pré-ouverture n'est pas comptée : on n'y échange pas.
        """
        _require_aware(start)
        if end <= start:
            return 0.0
        return sum(
            max(0.0, (min(end, interval.closes_at) - max(start, interval.opens_at)).total_seconds())
            for interval in self.intervals_around(start)
        )

    def average_session_seconds(self) -> float:
        """Durée moyenne d'une séance quotidienne (5 jours ouvrés par semaine)."""
        return self.weekly_open_seconds() / TRADING_DAYS_PER_WEEK

    def weekly_open_seconds(self) -> float:
        """Durée totale des séances d'une semaine, en secondes (pré-ouverture exclue)."""
        reference_monday = date(2026, 1, 5)  # semaine sans changement d'heure
        return sum(
            (interval.closes_at - interval.opens_at).total_seconds()
            for interval in (self._interval(window, reference_monday) for window in self.windows)
        )

    def trading_seconds_per_year(self) -> float:
        """Secondes de séance par an : 252 jours fois la durée moyenne d'une séance.

        Sert à convertir une volatilité annuelle en volatilité par seconde de séance (ADR-007).
        """
        return TRADING_DAYS_PER_YEAR * self.average_session_seconds()

    def _interval(self, window: SessionWindow, monday: date) -> SessionInterval:
        open_day = monday + timedelta(days=window.opens.weekday)
        close_day = open_day + timedelta(days=window.days_until_close())
        opens_at = _to_utc(open_day, window.opens.at, self.timezone)
        closes_at = _to_utc(close_day, window.closes.at, self.timezone)
        pre_opens_at = opens_at - timedelta(minutes=window.pre_open_minutes)
        return SessionInterval(pre_opens_at, opens_at, closes_at)


def _boundaries(interval: SessionInterval) -> list[tuple[datetime, SessionState]]:
    boundaries = [
        (interval.opens_at, SessionState.OPEN),
        (interval.closes_at, SessionState.CLOSED),
    ]
    if interval.pre_opens_at < interval.opens_at:
        boundaries.append((interval.pre_opens_at, SessionState.PRE_OPEN))
    return boundaries


def _to_utc(day: date, local_time: time, timezone: ZoneInfo) -> datetime:
    return datetime.combine(day, local_time, tzinfo=timezone).astimezone(UTC)


def _require_aware(at: datetime) -> None:
    if at.tzinfo is None:
        raise ValueError("l'instant doit porter un fuseau horaire (UTC conseillé)")
