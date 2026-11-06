"""La charge de sinistres et la ruine (F-ACT-13 à 15)."""

import math

import numpy as np
import pytest
from hypothesis import given, settings
from hypothesis import strategies as st

from app.domain.ruin import (
    RuinAssumptions,
    expected_paid_cost,
    lognormal_parameters,
    paid_costs,
    ruin_result,
    simulate_claims,
    wilson_interval,
)

SEED = 11


def assumptions(**changes: float | int | None) -> RuinAssumptions:
    base: dict[str, float | int | None] = {
        "contracts": 1_000,
        "frequency": 0.08,
        "mean_cost": 2_000.0,
        "cost_variation": 2.0,
        "deductible": 0.0,
        "limit": None,
        "premium": 250.0,
        "expense_loading": 0.2,
        "capital": 100_000.0,
        "years": 3,
        "simulations": 1_000,
    }
    return RuinAssumptions(**{**base, **changes})  # type: ignore[arg-type]


def test_the_lognormal_parameters_by_hand() -> None:
    """Coefficient 1 : sigma au carré = ln 2 = 0,6931 ; mu = ln 100 - 0,3466 = 4,2586."""
    mu, sigma = lognormal_parameters(100.0, 1.0)

    assert sigma == pytest.approx(math.sqrt(math.log(2)))
    assert mu == pytest.approx(math.log(100) - math.log(2) / 2)


def test_without_deductible_nor_limit_the_cost_is_the_mean() -> None:
    assert expected_paid_cost(2_000.0, 2.0, 0.0, None) == pytest.approx(2_000.0)


def test_a_deductible_and_a_limit_lower_the_cost() -> None:
    free = expected_paid_cost(2_000.0, 2.0, 0.0, None)

    assert expected_paid_cost(2_000.0, 2.0, 500.0, None) < free
    assert expected_paid_cost(2_000.0, 2.0, 0.0, 10_000.0) < free


def test_the_formula_agrees_with_a_large_sample() -> None:
    mu, sigma = lognormal_parameters(2_000.0, 2.0)
    costs = np.random.default_rng(SEED).lognormal(mu, sigma, 2_000_000)

    paid = paid_costs(costs, 300.0, 20_000.0).mean()

    assert expected_paid_cost(2_000.0, 2.0, 300.0, 20_000.0) == pytest.approx(paid, rel=0.01)


def test_the_simulated_mean_agrees_with_the_formula() -> None:
    chosen = assumptions(simulations=4_000, cost_variation=1.0)

    result = ruin_result(chosen, simulate_claims(chosen, SEED))

    assert result.mean_claims == pytest.approx(result.expected_claims, rel=0.01)


def test_the_same_seed_gives_the_same_claims() -> None:
    chosen = assumptions()

    assert np.array_equal(simulate_claims(chosen, SEED), simulate_claims(chosen, SEED))


def test_the_ruin_by_hand() -> None:
    """Capital 100, 100 de primes nettes par an : 150 de sinistres la 1re année laissent 50.

    La 2e année, 200 de sinistres laissent -50 : ruine. L'autre simulation ne ruine jamais.
    """
    chosen = assumptions(
        contracts=100, premium=1.25, expense_loading=0.2, capital=100.0, years=2, simulations=2
    )
    claims = np.array([[150.0, 200.0], [50.0, 50.0]])

    result = ruin_result(chosen, claims)

    assert result.net_premium == pytest.approx(100.0)
    assert result.ruin_probability == 0.5


def test_a_recovery_does_not_cancel_a_ruin() -> None:
    """Une année négative suffit, même si la suivante remonte."""
    chosen = assumptions(
        contracts=100, premium=1.25, expense_loading=0.2, capital=10.0, years=2, simulations=1
    )
    claims = np.array([[200.0, 0.0]])

    assert ruin_result(chosen, claims).ruin_probability == 1.0


def test_the_wilson_interval_by_hand() -> None:
    """Aucune ruine sur 1 000 : l'intervalle ne s'arrête pas à zéro, il va jusqu'à 0,38 %."""
    low, high = wilson_interval(0, 1_000)

    assert low == 0
    assert high == pytest.approx(0.00383, abs=1e-4)


def test_the_histogram_covers_every_year() -> None:
    chosen = assumptions()

    result = ruin_result(chosen, simulate_claims(chosen, SEED))

    assert sum(bar.share for bar in result.histogram) == pytest.approx(1.0)
    assert [item.year for item in result.surplus] == [1, 2, 3]


@settings(max_examples=25, deadline=None)
@given(extra=st.floats(min_value=0, max_value=1_000_000))
def test_more_capital_never_raises_the_ruin(extra: float) -> None:
    poor = assumptions(capital=10_000.0, simulations=500)
    rich = assumptions(capital=10_000.0 + extra, simulations=500)
    claims = simulate_claims(poor, SEED)

    assert ruin_result(rich, claims).ruin_probability <= ruin_result(poor, claims).ruin_probability
