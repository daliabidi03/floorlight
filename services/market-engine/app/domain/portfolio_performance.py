"""Performance d'un portefeuille dans le temps (UI-05 ; docs/formules.md F-PRF-01 à F-PRF-03).

La courbe de valeur est reconstruite à partir du journal du portefeuille : chaque jour ouvré, les
liquidités et les quantités détenues en fin de journée, valorisées à la clôture de chaque instrument
convertie au taux de la même journée (la dernière clôture connue si la place était fermée).
"""

from bisect import bisect_right
from calendar import monthrange
from collections.abc import Callable, Mapping, Sequence
from dataclasses import dataclass
from datetime import date, timedelta
from enum import StrEnum

SATURDAY = 5
DAYS_PER_WEEK = 7
MONTHS_PER_YEAR = 12
FIVE_YEARS_IN_MONTHS = 5 * MONTHS_PER_YEAR

# Prix d'une unité dans la devise du portefeuille, un jour donné ; None si aucun cours n'est connu
PriceInReference = Callable[[str, date], float | None]


class Period(StrEnum):
    ONE_DAY = "ONE_DAY"
    ONE_WEEK = "ONE_WEEK"
    ONE_MONTH = "ONE_MONTH"
    THREE_MONTHS = "THREE_MONTHS"
    YEAR_TO_DATE = "YEAR_TO_DATE"
    ONE_YEAR = "ONE_YEAR"
    FIVE_YEARS = "FIVE_YEARS"
    SINCE_START = "SINCE_START"


@dataclass(frozen=True, slots=True)
class DayState:
    """Liquidités et quantités détenues à la fin d'une journée, devise du portefeuille."""

    day: date
    cash: float
    quantities: Mapping[str, float]


@dataclass(frozen=True, slots=True)
class ValuePoint:
    day: date
    value: float


@dataclass(frozen=True, slots=True)
class PeriodReturn:
    """Rendement simple sur une période (F-PRF-02) ; `is_since_start` : la période dépasse
    l'âge du portefeuille, le rendement part de son premier jour."""

    period: Period
    start: ValuePoint
    end: ValuePoint
    simple_return: float
    is_since_start: bool


def last_known(series: Mapping[date, float], day: date) -> float | None:
    """Dernière valeur connue à cette date ou avant ; None s'il n'y en a pas encore."""
    days = sorted(series)
    index = bisect_right(days, day)
    return None if index == 0 else series[days[index - 1]]


def calendar_days(start: date, end: date) -> list[date]:
    """Jours ouvrés du premier au dernier, le premier toujours compris (ouverture un samedi)."""
    days = [start]
    day = start + timedelta(days=1)
    while day <= end:
        if day.weekday() < SATURDAY:
            days.append(day)
        day += timedelta(days=1)
    return days


def value_curve(
    states: Sequence[DayState], end: date, price_in_reference: PriceInReference
) -> list[ValuePoint]:
    """Valeur de chaque jour (F-PRF-01) : liquidités + Σ quantité x prix converti.

    Un jour où un instrument détenu n'a encore aucun cours connu est écarté : sa valeur serait
    inventée.
    """
    if not states:
        return []
    ordered = sorted(states, key=lambda state: state.day)
    state_days = [state.day for state in ordered]
    points = []
    for day in calendar_days(ordered[0].day, end):
        state = ordered[bisect_right(state_days, day) - 1]
        value = state.cash
        for symbol, quantity in state.quantities.items():
            price = price_in_reference(symbol, day)
            if price is None:
                break
            value += quantity * price
        else:
            points.append(ValuePoint(day=day, value=value))
    return points


def period_start_day(period: Period, end: date) -> date | None:
    """Premier jour de la période qui finit `end` ; None : depuis le début."""
    if period is Period.ONE_DAY:
        return end - timedelta(days=1)
    if period is Period.ONE_WEEK:
        return end - timedelta(days=DAYS_PER_WEEK)
    if period is Period.ONE_MONTH:
        return _months_before(end, 1)
    if period is Period.THREE_MONTHS:
        return _months_before(end, 3)
    if period is Period.YEAR_TO_DATE:
        # Depuis le début de l'année : la dernière valeur de l'année précédente sert de départ
        return date(end.year - 1, 12, 31)
    if period is Period.ONE_YEAR:
        return _months_before(end, MONTHS_PER_YEAR)
    if period is Period.FIVE_YEARS:
        return _months_before(end, FIVE_YEARS_IN_MONTHS)
    return None


def period_return(
    points: Sequence[ValuePoint], period: Period, opening_value: float | None
) -> PeriodReturn | None:
    """Rendement simple de la période (F-PRF-02) : valeur de fin / valeur de début - 1.

    Le début est la dernière valeur connue au premier jour de la période (la veille pour 1 jour) ;
    si le portefeuille est plus jeune que la période, sa valeur à l'ouverture (`opening_value`, le
    capital avant tout ordre) : le premier point de la courbe est déjà une fin de journée, frais
    et écarts du premier jour compris. Sans valeur d'ouverture (un indice), son premier point.
    """
    if not points:
        return None
    end = points[-1]
    target = period_start_day(period, end.day)
    earlier = [point for point in points[:-1] if target is None or point.day <= target]
    is_since_start = target is None or not earlier
    start = earlier[-1] if not is_since_start else points[0]
    if is_since_start and opening_value is not None:
        start = ValuePoint(day=points[0].day, value=opening_value)
    if start.value == 0:
        return None
    return PeriodReturn(
        period=period,
        start=start,
        end=end,
        simple_return=end.value / start.value - 1,
        is_since_start=is_since_start,
    )


def rebased(points: Sequence[ValuePoint], closes: Mapping[date, float]) -> list[ValuePoint]:
    """Un indice ramené à la valeur du portefeuille au premier jour (F-PRF-03) : même départ,
    les deux courbes se comparent directement."""
    if not points:
        return []
    first = last_known(closes, points[0].day)
    if first is None or first == 0:
        return []
    result = []
    for point in points:
        close = last_known(closes, point.day)
        if close is not None:
            result.append(ValuePoint(day=point.day, value=points[0].value * close / first))
    return result


def _months_before(day: date, months: int) -> date:
    """Le même jour, `months` mois plus tôt ; sinon le dernier jour du mois (31 → 30)."""
    month_index = day.year * MONTHS_PER_YEAR + day.month - 1 - months
    year, month = divmod(month_index, MONTHS_PER_YEAR)
    last_day = monthrange(year, month + 1)[1]
    return date(year, month + 1, min(day.day, last_day))
