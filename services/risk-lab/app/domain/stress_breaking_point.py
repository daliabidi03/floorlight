"""Le point de rupture de chaque banque (EXT-139, F-ST-20).

Question d'un superviseur : « combien de fois ce scénario faut-il pour faire passer la banque sous
le minimum ? ». On multiplie tous les chocs du scénario par un même facteur k et l'on cherche, par
dichotomie, le plus petit k qui amène la solvabilité au plus bas sous le seuil.

C'est le complément du stress test inversé (F-ST-14) : celui-ci cherche le choc le plus plausible,
celui-là garde la forme du scénario choisi et ne fait varier que son ampleur.
"""

from dataclasses import dataclass

from app.domain.bank_panel import Bank, IndicatorCode
from app.domain.stress_chain import CreditSensitivity, project
from app.domain.stress_scenarios import Scenario

# Au-delà de 8 fois le scénario, les chocs sortent de tout ce qui a été observé : on s'arrête
MAX_MULTIPLE = 8.0
# Précision de la dichotomie, en multiple du scénario
MULTIPLE_TOLERANCE = 0.01
BCT_MINIMUM_SOLVENCY = 0.10


@dataclass(frozen=True)
class BreakingPoint:
    """`multiple` : le facteur qui fait passer sous le seuil ; `None` si la banque y résiste."""

    bank_code: str
    threshold: float
    starting_solvency: float
    # Déjà sous le seuil avant tout choc : aucun multiple n'a de sens
    is_already_below: bool
    multiple: float | None


def lowest_solvency(bank: Bank, scenario: Scenario, sensitivity: CreditSensitivity) -> float:
    """La solvabilité au plus bas sur tout le scénario, départ compris."""
    projection = project(bank, scenario, sensitivity)
    return min(
        [projection.start[IndicatorCode.SOLVENCY_RATIO]]
        + [year.indicators[IndicatorCode.SOLVENCY_RATIO] for year in projection.years]
    )


def breaking_point(
    bank: Bank,
    scenario: Scenario,
    sensitivity: CreditSensitivity,
    threshold: float = BCT_MINIMUM_SOLVENCY,
) -> BreakingPoint:
    """F-ST-20 : le plus petit k tel que la solvabilité au plus bas sous k x scénario < seuil."""
    starting = lowest_solvency(bank, scenario.scaled(0.0), sensitivity)
    if starting < threshold:
        return BreakingPoint(bank.code, threshold, starting, is_already_below=True, multiple=0.0)
    if lowest_solvency(bank, scenario.scaled(MAX_MULTIPLE), sensitivity) >= threshold:
        return BreakingPoint(bank.code, threshold, starting, is_already_below=False, multiple=None)
    low, high = 0.0, MAX_MULTIPLE
    while high - low > MULTIPLE_TOLERANCE:
        middle = (low + high) / 2
        if lowest_solvency(bank, scenario.scaled(middle), sensitivity) < threshold:
            high = middle
        else:
            low = middle
    return BreakingPoint(bank.code, threshold, starting, is_already_below=False, multiple=high)
