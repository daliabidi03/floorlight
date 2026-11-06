"""La plausibilité d'un scénario : relative, et sensible aux corrélations."""

import numpy as np
import pytest

from app.domain.scenario_plausibility import (
    DIMENSIONS,
    MacroHistory,
    distance,
    plausibility_index,
)
from app.domain.stress_scenarios import NO_SHOCK, RECESSION, Scenario, ShockVariable, out_of_bounds
from app.ml.reference_satellite import macro_history

# Quatre variables indépendantes d'écart type 1 : la distance se calcule à la main
PLAIN = MacroHistory(covariance=np.eye(4))


def one_year(**shocks: float) -> Scenario:
    return Scenario(
        "TEST", "Essai", "", {ShockVariable(k): (v,) for k, v in shocks.items()}, horizon=1
    )


def test_the_distance_adds_the_squares_of_independent_moves() -> None:
    # 2² + 1² + (3 / 1)² de défaut
    scenario = one_year(GDP_GROWTH=2.0, UNEMPLOYMENT=1.0, DEFAULT_RATE=3.0)

    assert distance(scenario, PLAIN) == pytest.approx(4 + 1 + 9)


def test_no_shock_has_the_highest_index() -> None:
    assert plausibility_index(NO_SHOCK, PLAIN) == pytest.approx(100)


def test_the_index_falls_with_the_distance() -> None:
    expected = 100 * np.exp(-14 / (2 * DIMENSIONS))

    assert plausibility_index(
        one_year(GDP_GROWTH=2.0, UNEMPLOYMENT=1.0, DEFAULT_RATE=3.0), PLAIN
    ) == pytest.approx(expected)


def test_a_stronger_scenario_is_less_plausible() -> None:
    history = macro_history()

    assert plausibility_index(RECESSION.scaled(2), history) < plausibility_index(RECESSION, history)


def test_correlated_moves_are_less_rare_than_opposite_ones() -> None:
    """Chômage en hausse et croissance en baisse vont ensemble, pas l'inverse."""
    history = macro_history()
    usual = one_year(GDP_GROWTH=-3.0, UNEMPLOYMENT=2.0)
    strange = one_year(GDP_GROWTH=3.0, UNEMPLOYMENT=2.0)

    assert distance(usual, history) < distance(strange, history)


def test_a_slider_cannot_leave_its_bounds() -> None:
    assert out_of_bounds({ShockVariable.GDP_GROWTH: (-4.0, -30.0)}) == [ShockVariable.GDP_GROWTH]
    assert out_of_bounds({ShockVariable.GDP_GROWTH: (-4.0, 1.0)}) == []
