"""Mode Rejeu historique (CLAUDE.md §5, ADR-007 D11) : l'historique journalier rejoué en accéléré.

- **Horloge virtuelle** : elle part du début de la date choisie et avance de `vitesse` secondes
  par seconde réelle (vitesse 1 à 1000). Quand aucune place n'est en séance, elle saute à la
  prochaine ouverture : un week-end ne dure pas deux jours à la vitesse 1.
- **Prix** (F-MKT-15) : pour chaque journée, un chemin part de l'ouverture réelle, passe par le
  plus haut et le plus bas réels et finit à la clôture réelle. Seuls ces quatre prix sont réels ;
  le chemin entre eux est reconstruit (pont brownien), d'où le badge « Rejeu ».
- **Avancement dans la journée** : la part du temps de séance déjà écoulé dans la journée de
  bourse (0 à l'ouverture, 1 à la clôture) ; marché ouvert 24 h/24, la part de la journée.

Fonctions pures : le hasard est passé en paramètre (même chemin pour la même journée).
"""

import itertools
import math
from dataclasses import dataclass
from datetime import datetime, timedelta

import numpy as np

from app.domain.trading_session import WeeklySchedule

# Points du chemin d'une journée : une minute de séance à New York (6 h 30).
PATH_POINTS = 390
# Instants où le chemin touche ses extrêmes, en part de la journée
FIRST_EXTREME_RANGE = (0.15, 0.45)
SECOND_EXTREME_RANGE = (0.55, 0.85)
# Amplitude des détours entre deux points imposés, en part de l'amplitude de la journée
NOISE_SHARE = 0.15


def extremes_in_order(
    open_price: float, close: float, high: float, low: float
) -> tuple[float, float]:
    """Ordre des extrêmes : en hausse, le plus bas d'abord ; en baisse, le plus haut d'abord."""
    return (low, high) if close >= open_price else (high, low)


def _bridge(
    start: float, end: float, steps: int, scale: float, random: np.random.Generator
) -> list[float]:
    """Pont brownien de `start` à `end` en `steps` pas : steps + 1 valeurs, extrémités exactes."""
    walk = np.concatenate([[0.0], np.cumsum(random.normal(0.0, scale, steps))])
    weights = np.linspace(0.0, 1.0, steps + 1)
    values = start + (end - start) * weights + walk - weights * walk[-1]
    return [float(value) for value in values]


def intraday_path(
    open_price: float,
    high: float,
    low: float,
    close: float,
    random: np.random.Generator,
    points: int = PATH_POINTS,
) -> list[float]:
    """Chemin de `points` prix : ouverture, les deux extrêmes, clôture, sans jamais sortir de
    [plus bas, plus haut]. Le premier prix est l'ouverture, le dernier la clôture."""
    first, second = extremes_in_order(open_price, close, high, low)
    last = points - 1
    first_at = max(1, round(random.uniform(*FIRST_EXTREME_RANGE) * last))
    second_drawn = round(random.uniform(*SECOND_EXTREME_RANGE) * last)
    second_at = min(last - 1, max(first_at + 1, second_drawn))
    scale = NOISE_SHARE * (high - low) / math.sqrt(points)
    anchors = [(0, open_price), (first_at, first), (second_at, second), (last, close)]
    path: list[float] = [open_price]
    for (start_at, start), (end_at, end) in itertools.pairwise(anchors):
        path.extend(_bridge(start, end, end_at - start_at, scale, random)[1:])
    # Rognage : les détours du pont ne sortent jamais de la journée réelle. Les quatre points
    # imposés sont déjà dans l'intervalle, ils restent exacts.
    return [min(high, max(low, price)) for price in path]


def price_at(path: list[float], progress: float) -> float:
    """Prix à un avancement de la journée (0 → ouverture, 1 → clôture), par interpolation."""
    position = min(1.0, max(0.0, progress)) * (len(path) - 1)
    lower = math.floor(position)
    upper = min(lower + 1, len(path) - 1)
    weight = position - lower
    return path[lower] * (1 - weight) + path[upper] * weight


def day_progress(
    schedule: WeeklySchedule,
    day_start: datetime,
    day_end: datetime,
    at: datetime,
    is_session_schedule_enforced: bool,
) -> float | None:
    """Part écoulée de la journée de bourse à l'instant `at` ; None si elle n'a pas de séance."""
    if not is_session_schedule_enforced:
        return (at - day_start) / (day_end - day_start)
    total = schedule.open_seconds_between(day_start, day_end)
    if total == 0:
        return None
    return schedule.open_seconds_between(day_start, at) / total


def session_close(
    schedule: WeeklySchedule, day_start: datetime, day_end: datetime
) -> datetime | None:
    """Fin de la dernière séance de la journée de bourse ; None si la journée n'en a pas."""
    closes = [
        min(day_end, interval.closes_at)
        for interval in schedule.intervals_around(day_start)
        if interval.opens_at < day_end and interval.closes_at > day_start
    ]
    return max(closes, default=None)


@dataclass(slots=True)
class ReplayClock:
    """Horloge virtuelle : à l'instant réel `real_anchor`, il était `virtual_anchor` (passé)."""

    virtual_anchor: datetime
    real_anchor: datetime
    speed: int

    def virtual_now(self, real_now: datetime) -> datetime:
        elapsed = (real_now - self.real_anchor).total_seconds()
        return self.virtual_anchor + timedelta(seconds=elapsed * self.speed)

    def jump_to(self, virtual: datetime, real_now: datetime) -> None:
        """Repart de `virtual` maintenant (saut d'une période fermée, fin de l'historique)."""
        self.virtual_anchor = virtual
        self.real_anchor = real_now


def next_opening(schedules: list[WeeklySchedule], at: datetime) -> datetime:
    """Prochaine ouverture d'une des places après `at` (au plus une semaine plus tard)."""
    openings: list[datetime] = [
        interval.opens_at
        for schedule in schedules
        for interval in schedule.intervals_around(at)
        if interval.opens_at > at
    ]
    return min(openings)
