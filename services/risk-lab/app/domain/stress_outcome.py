"""Ce qu'on retient d'une trajectoire (ST-MDL-03 à 05, ADR-037 D5, F-ST-09 à 11)."""

from dataclasses import dataclass
from enum import StrEnum

from app.domain.bank_panel import IndicatorCode
from app.domain.stress_chain import Projection, YearResult

MAX_SCORE = 100.0


class Zone(StrEnum):
    GREEN = "GREEN"
    ORANGE = "ORANGE"
    RED = "RED"


@dataclass(frozen=True)
class Threshold:
    """Orange puis rouge ; `is_low_bad` : le danger est sous le seuil, comme la solvabilité."""

    orange: float
    red: float
    is_low_bad: bool


# Solvabilité : minimum de 10 % de la BCT (circulaire 2018-06), orange 2 points au-dessus.
# Les autres seuils sont des repères de lecture, modifiables par l'administrateur (ADM-05).
DEFAULT_THRESHOLDS = {
    IndicatorCode.SOLVENCY_RATIO: Threshold(0.12, 0.10, is_low_bad=True),
    IndicatorCode.NPL_RATIO: Threshold(0.15, 0.20, is_low_bad=False),
    IndicatorCode.COST_OF_RISK: Threshold(0.02, 0.04, is_low_bad=False),
    IndicatorCode.ROA: Threshold(0.005, 0.0, is_low_bad=True),
    IndicatorCode.ROE: Threshold(0.05, 0.0, is_low_bad=True),
    IndicatorCode.NET_MARGIN: Threshold(0.015, 0.01, is_low_bad=True),
    IndicatorCode.LIQUIDITY_RATIO: Threshold(0.10, 0.05, is_low_bad=True),
}


def zone_of(value: float, threshold: Threshold) -> Zone:
    """F-ST-09 : un indicateur tombe dans une zone selon ses deux seuils."""
    if threshold.is_low_bad:
        if value < threshold.red:
            return Zone.RED
        return Zone.ORANGE if value < threshold.orange else Zone.GREEN
    if value > threshold.red:
        return Zone.RED
    return Zone.ORANGE if value > threshold.orange else Zone.GREEN


def is_ordered(threshold: Threshold) -> bool:
    """Le seuil orange vient toujours avant le rouge, dans le sens où l'indicateur se dégrade."""
    if threshold.is_low_bad:
        return threshold.orange > threshold.red
    return threshold.orange < threshold.red


@dataclass(frozen=True)
class HeatCell:
    """Un indicateur au plus mal sur tout le scénario, et son écart au départ."""

    code: IndicatorCode
    worst: float
    change: float
    zone: Zone


@dataclass(frozen=True)
class HeatRow:
    """Un scénario et tous les indicateurs de la carte de chaleur."""

    code: str
    name: str
    cells: list[HeatCell]


def heat_cells(
    projection: Projection, thresholds: dict[IndicatorCode, Threshold] | None = None
) -> list[HeatCell]:
    """Une ligne de la carte de chaleur (ST-RES-05) : un scénario, tous les indicateurs."""
    chosen = thresholds or DEFAULT_THRESHOLDS
    cells = []
    for code, threshold in chosen.items():
        values = [result.indicators[code] for result in projection.years]
        worst = min(values) if threshold.is_low_bad else max(values)
        cells.append(
            HeatCell(code, worst, worst - projection.start[code], zone_of(worst, threshold))
        )
    return cells


@dataclass(frozen=True)
class Outcome:
    credit_losses: float
    market_losses: float
    revenue_losses: float
    absorbed_by_depositors: float
    equity_impact: float
    capital_need: float
    resilience_score: float
    # La première année sous le minimum de solvabilité ; rien si le seuil tient
    years_before_breach: int | None
    worst_zone: Zone


def capital_need(lowest_equity: float, risk_weighted_assets: float, minimum: float) -> float:
    """F-ST-10 : ce qu'il faudrait lever pour revenir au minimum de solvabilité."""
    return max(0.0, minimum * risk_weighted_assets - lowest_equity)


def resilience_score(start: float, lowest: float, minimum: float) -> float:
    """F-ST-11 : 100 si la solvabilité ne bouge pas, 0 au minimum réglementaire ou en dessous.

    Une banque déjà sous le minimum au départ vaut 0.
    """
    room = start - minimum
    if room <= 0:
        return 0.0
    return min(MAX_SCORE, max(0.0, MAX_SCORE * (lowest - minimum) / room))


def _breach_year(years: list[YearResult], minimum: float) -> int | None:
    breached = [
        result.year for result in years if result.indicators[IndicatorCode.SOLVENCY_RATIO] < minimum
    ]
    return breached[0] if breached else None


def _worst_zone(years: list[YearResult], thresholds: dict[IndicatorCode, Threshold]) -> Zone:
    zones = {
        zone_of(result.indicators[code], threshold)
        for result in years
        for code, threshold in thresholds.items()
    }
    return next((zone for zone in (Zone.RED, Zone.ORANGE) if zone in zones), Zone.GREEN)


def outcome_of(
    projection: Projection, thresholds: dict[IndicatorCode, Threshold] | None = None
) -> Outcome:
    chosen = thresholds or DEFAULT_THRESHOLDS
    minimum = chosen[IndicatorCode.SOLVENCY_RATIO].red
    years = projection.years
    profile = projection.bank.profile
    lowest_equity = min((result.equity for result in years), default=profile.equity)
    solvencies = [result.indicators[IndicatorCode.SOLVENCY_RATIO] for result in years]
    start = projection.start[IndicatorCode.SOLVENCY_RATIO]
    return Outcome(
        credit_losses=sum(result.losses.credit for result in years),
        market_losses=sum(result.losses.market for result in years),
        revenue_losses=sum(result.losses.revenue for result in years),
        absorbed_by_depositors=sum(result.losses.absorbed_by_depositors for result in years),
        equity_impact=(years[-1].equity if years else profile.equity) - profile.equity,
        capital_need=capital_need(lowest_equity, profile.risk_weighted_assets, minimum),
        resilience_score=resilience_score(start, min(solvencies, default=start), minimum),
        years_before_breach=_breach_year(years, minimum),
        worst_zone=_worst_zone(years, chosen),
    )
