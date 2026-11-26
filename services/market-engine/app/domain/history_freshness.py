"""Fraîcheur de l'historique réel (EXT-242, A.2 n° 1) : un historique est en retard quand sa
dernière séance date de plus de 2 jours ouvrés avant la dernière journée de semaine terminée.

Deux jours de marge : un jour férié d'une place (Thanksgiving à New York, par exemple) ne déclenche
pas d'alerte ; un prolongement arrêté depuis trois jours ouvrés, si.
"""

from collections.abc import Iterable
from dataclasses import dataclass
from datetime import date, timedelta

MAX_LATE_BUSINESS_DAYS = 2
SATURDAY = 5


def last_completed_weekday(today: date) -> date:
    """La dernière journée de semaine terminée avant `today` (un lundi : le vendredi)."""
    day = today - timedelta(days=1)
    while day.weekday() >= SATURDAY:
        day -= timedelta(days=1)
    return day


def business_days_after(earlier: date, later: date) -> int:
    """Le nombre de jours de semaine après `earlier`, jusqu'à `later` compris."""
    days = 0
    day = earlier + timedelta(days=1)
    while day <= later:
        if day.weekday() < SATURDAY:
            days += 1
        day += timedelta(days=1)
    return days


@dataclass(frozen=True, slots=True)
class HistoryFreshness:
    """`instruments` suivis, dont `late` en retard ; `oldest_last_day` : la plus ancienne
    dernière séance parmi eux (nulle si aucun n'est en retard)."""

    reference_day: date
    instruments: int
    late: int
    oldest_last_day: date | None

    @property
    def is_up_to_date(self) -> bool:
        return self.late == 0


def history_freshness(last_days: Iterable[date], today: date) -> HistoryFreshness:
    reference = last_completed_weekday(today)
    known = list(last_days)
    late = [day for day in known if business_days_after(day, reference) > MAX_LATE_BUSINESS_DAYS]
    return HistoryFreshness(
        reference_day=reference,
        instruments=len(known),
        late=len(late),
        oldest_last_day=min(late) if late else None,
    )
