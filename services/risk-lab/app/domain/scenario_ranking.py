"""Quels scénarios comptent pour une banque (ST-SCN-11, ADR-037 D6)."""

from dataclasses import dataclass

from app.domain.bank_panel import BASE_YEAR, IndicatorCode
from app.domain.stress_chain import Projection
from app.domain.stress_outcome import Threshold, outcome_of

PERCENT = 100.0
NARROW_NO_BREAK_SPACE = "\u202f"
# Sous un million de dinars, le besoin ne se dit pas : la banque est sur le seuil
MIN_STATED_NEED = 1.0


@dataclass(frozen=True)
class RankedScenario:
    code: str
    name: str
    # Points de solvabilité perdus au plus bas
    severity: float
    plausibility: float
    # Sévérité pondérée par la plausibilité : ce qui mérite d'être regardé d'abord
    weight: float
    consequence: str


def _points(value: float) -> str:
    return f"{value:.1f}".replace(".", ",")


def consequence_of(
    projection: Projection,
    severity: float,
    thresholds: dict[IndicatorCode, Threshold] | None = None,
) -> str:
    """Le résumé d'un scénario pour cette banque, en une phrase."""
    outcome = outcome_of(projection, thresholds)
    lost = f"La solvabilité perd {_points(severity)} points"
    if outcome.years_before_breach is not None and outcome.capital_need < MIN_STATED_NEED:
        return f"{lost} et touche le minimum en {BASE_YEAR + outcome.years_before_breach}."
    if outcome.years_before_breach is not None:
        need = f"{outcome.capital_need:,.0f}".replace(",", NARROW_NO_BREAK_SPACE)
        return (
            f"{lost} et passe sous le minimum en {BASE_YEAR + outcome.years_before_breach} : "
            f"il faudrait {need} MDT."
        )
    return f"{lost} et reste au-dessus du minimum."


def rank(
    projection: Projection,
    plausibility: float,
    thresholds: dict[IndicatorCode, Threshold] | None = None,
) -> RankedScenario:
    start = projection.start[IndicatorCode.SOLVENCY_RATIO]
    lowest = min(result.indicators[IndicatorCode.SOLVENCY_RATIO] for result in projection.years)
    severity = (start - lowest) * PERCENT
    return RankedScenario(
        code=projection.scenario.code,
        name=projection.scenario.name,
        severity=severity,
        plausibility=plausibility,
        weight=severity * plausibility / PERCENT,
        consequence=consequence_of(projection, severity, thresholds),
    )
