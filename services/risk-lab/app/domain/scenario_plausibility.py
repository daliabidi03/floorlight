"""À quel point un scénario sort de l'ordinaire (ST-SCN-11, ADR-037 D6, F-ST-12).

La distance de Mahalanobis mesure l'écart à l'histoire en tenant compte des corrélations : chômage
et croissance bougent ensemble, et un choc sur les deux à la fois n'est pas deux fois plus rare.
L'indice qui en sort classe les scénarios ; ce n'est pas une probabilité.
"""

import math
from dataclasses import dataclass

import numpy as np
import numpy.typing as npt

from app.domain.stress_scenarios import Scenario, ShockVariable

FloatArray = npt.NDArray[np.float64]

CORRELATED = (
    ShockVariable.GDP_GROWTH,
    ShockVariable.UNEMPLOYMENT,
    ShockVariable.POLICY_RATE,
    ShockVariable.EQUITY_MARKET,
)
# Ces trois-là n'ont pas d'historique public : un repère d'écart annuel, posé par l'équipe
USUAL_MOVES = {
    ShockVariable.DEFAULT_RATE: 1.0,
    ShockVariable.COLLATERAL_VALUE: 8.0,
    ShockVariable.REVENUE: 6.0,
}
DIMENSIONS = len(CORRELATED) + len(USUAL_MOVES)
MAX_INDEX = 100.0
LEVELS = (ShockVariable.UNEMPLOYMENT, ShockVariable.POLICY_RATE, ShockVariable.EQUITY_MARKET)


@dataclass(frozen=True)
class MacroHistory:
    """Les mouvements annuels observés : un écart de croissance, des variations des autres."""

    covariance: FloatArray


def year_moves(scenario: Scenario, year: int) -> FloatArray:
    """Ce qui bouge dans l'année : les variables en niveau comptent par leur variation."""

    def move(variable: ShockVariable) -> float:
        value = scenario.value(variable, year)
        if variable in LEVELS and year > 0:
            return value - scenario.value(variable, year - 1)
        return value

    return np.asarray([move(variable) for variable in CORRELATED], dtype=np.float64)


def distance(scenario: Scenario, history: MacroHistory) -> float:
    """Le carré de la distance, sur l'année la plus extrême du scénario."""
    inverse = np.linalg.inv(history.covariance)
    worst = 0.0
    for year in range(scenario.horizon):
        moves = year_moves(scenario, year)
        squared = float(moves @ inverse @ moves)
        for variable, usual in USUAL_MOVES.items():
            squared += (scenario.value(variable, year) / usual) ** 2
        worst = max(worst, squared)
    return worst


def plausibility_index(scenario: Scenario, history: MacroHistory) -> float:
    """100 pour une année ordinaire, proche de 0 pour une année jamais vue."""
    return MAX_INDEX * math.exp(-distance(scenario, history) / (2 * DIMENSIONS))
