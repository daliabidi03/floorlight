"""Générer des scénarios (ST-SCN-02, ADR-037 D6, F-ST-13 et F-ST-14).

Monte Carlo : des années tirées avec les corrélations historiques ; on garde celle qui fait aussi
mal que le quantile voulu. Inversé : partant de la banque, on cherche le choc le plus plausible qui
la fait passer sous un seuil.
"""

from collections.abc import Callable
from dataclasses import dataclass

import numpy as np

from app.domain.bank_panel import Bank, IndicatorCode
from app.domain.scenario_plausibility import CORRELATED, FloatArray, MacroHistory
from app.domain.stress_chain import CreditSensitivity, Projection, project
from app.domain.stress_scenarios import MAX_HORIZON_YEARS, Scenario, ShockVariable

DRAWS = 2000
TAIL = 0.95
# Une crise se prolonge : la deuxième année ajoute la moitié de la première
SECOND_YEAR_SHARE = 0.5
GRADIENT_STEP = 0.1
MAX_STANDARD_DEVIATIONS = 8.0
SEARCH_STEPS = 40
RESOLVABLE_GAP = 1e-5


@dataclass(frozen=True)
class GeneratedScenario:
    scenario: Scenario
    # Solvabilité au plus bas : la médiane des tirages, ou celle du scénario retenu
    median_solvency: float
    retained_solvency: float


class ThresholdOutOfReachError(ValueError):
    """Aucun choc plausible n'amène la banque à ce seuil."""


def _lowest_solvency(projection: Projection) -> float:
    return min(result.indicators[IndicatorCode.SOLVENCY_RATIO] for result in projection.years)


def scenario_of_year(moves: FloatArray, code: str, name: str, description: str) -> Scenario:
    """Une année de mouvements, prolongée : les niveaux restent, la croissance se redresse."""
    shocks: dict[ShockVariable, tuple[float, ...]] = {}
    for column, variable in enumerate(CORRELATED):
        first = float(moves[column])
        if variable is ShockVariable.GDP_GROWTH:
            shocks[variable] = (first, first * SECOND_YEAR_SHARE, 0.0)
        else:
            second = first * (1 + SECOND_YEAR_SHARE)
            shocks[variable] = (first, second, second)
    return Scenario(code, name, description, shocks, MAX_HORIZON_YEARS)


def monte_carlo(
    bank: Bank,
    history: MacroHistory,
    sensitivity: CreditSensitivity,
    seed: int,
    on_progress: Callable[[float], None] = lambda _done: None,
) -> GeneratedScenario:
    """F-ST-13 : le tirage dont la solvabilité est à ce quantile de la distribution."""
    generator = np.random.default_rng(seed)
    draws = generator.multivariate_normal(
        np.zeros(len(CORRELATED)), history.covariance, size=DRAWS, method="cholesky"
    )
    results: list[tuple[float, int]] = []
    for row in range(DRAWS):
        scenario = scenario_of_year(draws[row], "DRAW", "Tirage", "")
        results.append((_lowest_solvency(project(bank, scenario, sensitivity)), row))
        if row % (DRAWS // 10) == 0:
            on_progress(row / DRAWS)
    results.sort()
    worst_share = round((1 - TAIL) * DRAWS)
    retained_solvency, chosen = results[worst_share]
    median = results[DRAWS // 2][0]
    percent = round(TAIL * 100)
    scenario = scenario_of_year(
        draws[chosen],
        "MONTE_CARLO",
        f"Monte Carlo, {percent} % des tirages sont moins graves",
        f"{DRAWS} années tirées avec les corrélations américaines de 2001 à 2025.",
    )
    return GeneratedScenario(scenario, median, retained_solvency)


def _direction(bank: Bank, history: MacroHistory, sensitivity: CreditSensitivity) -> FloatArray:
    """Le sens le plus plausible : le gradient de la solvabilité, multiplié par la covariance."""
    deviations = np.sqrt(np.diag(history.covariance))
    start = _lowest_solvency(project(bank, _scaled_year(np.zeros(len(CORRELATED))), sensitivity))
    gradient = np.zeros(len(CORRELATED))
    for column in range(len(CORRELATED)):
        step = np.zeros(len(CORRELATED))
        step[column] = deviations[column] * GRADIENT_STEP
        shifted = _lowest_solvency(project(bank, _scaled_year(step), sensitivity))
        gradient[column] = (shifted - start) / step[column]
    direction = np.asarray(history.covariance @ gradient, dtype=np.float64)
    length = float(np.sqrt(direction @ np.linalg.inv(history.covariance) @ direction))
    return np.asarray(direction / length, dtype=np.float64)


def _scaled_year(moves: FloatArray) -> Scenario:
    return scenario_of_year(moves, "REVERSE", "Essai", "")


def reverse_stress_test(
    bank: Bank, threshold: float, history: MacroHistory, sensitivity: CreditSensitivity
) -> GeneratedScenario:
    """F-ST-14 : le plus petit choc, dans le sens le plus plausible, qui atteint le seuil."""
    start = project(bank, _scaled_year(np.zeros(len(CORRELATED))), sensitivity)
    baseline = _lowest_solvency(start)
    if baseline <= threshold:
        raise ThresholdOutOfReachError("La banque est déjà sous ce seuil, sans aucun choc.")
    # Le choc doit dégrader : on cherche dans le sens où la solvabilité baisse
    direction = -_direction(bank, history, sensitivity)

    def solvency_at(scale: float) -> float:
        return _lowest_solvency(project(bank, _scaled_year(direction * scale), sensitivity))

    low, high = 0.0, MAX_STANDARD_DEVIATIONS
    if solvency_at(high) > threshold:
        raise ThresholdOutOfReachError(
            f"Même à {MAX_STANDARD_DEVIATIONS:.0f} écarts types, la banque reste au-dessus."
        )
    for _step in range(SEARCH_STEPS):
        middle = (low + high) / 2
        if solvency_at(middle) > threshold:
            low = middle
        else:
            high = middle
        if high - low < RESOLVABLE_GAP:
            break
    scenario = scenario_of_year(
        direction * high,
        "REVERSE",
        f"Inversé : {threshold * 100:.1f} % de solvabilité".replace(".", ","),
        f"Le choc le plus plausible qui y mène : {high:.1f} écarts types.".replace(".", ",", 1),
    )
    return GeneratedScenario(scenario, baseline, solvency_at(high))
