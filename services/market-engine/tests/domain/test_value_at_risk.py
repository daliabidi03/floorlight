"""VaR et Expected Shortfall par trois méthodes (F-RSK-02 à F-RSK-04), sur des exemples calculés
à la main (docs/formules.md)."""

import math

import numpy as np
import pytest
from hypothesis import given
from hypothesis import strategies as st

from app.domain.value_at_risk import (
    historical_loss,
    monte_carlo_loss,
    parametric_loss,
    tail_size,
)


class TestTail:
    def test_the_tail_is_rounded_up_and_never_empty(self) -> None:
        assert tail_size(100, 0.95) == 5  # 100 x 0,05 s'écrit 5,000000000000004 en flottant
        assert tail_size(40, 0.95) == 2
        assert tail_size(253, 0.95) == 13  # 12,65 → 13
        assert tail_size(10, 0.95) == 1


class TestHistorical:
    def test_var_is_the_kth_worst_return_and_es_the_mean_of_the_k_worst(self) -> None:
        # 40 rendements : -5 %, -3 %, -2 %, puis 37 fois +1 % ; queue de 2 → VaR 3 %, ES 4 %
        returns = np.array([-0.05, -0.03, -0.02, *([0.01] * 37)])
        np.random.default_rng(1).shuffle(returns)

        loss = historical_loss(returns)

        assert loss.value_at_risk == pytest.approx(0.03)
        assert loss.expected_shortfall == pytest.approx(0.04)

    @given(
        st.lists(
            st.floats(min_value=-0.5, max_value=0.5, allow_nan=False), min_size=20, max_size=300
        )
    )
    def test_the_expected_shortfall_is_never_below_the_var(self, values: list[float]) -> None:
        loss = historical_loss(np.array(values))
        assert loss.expected_shortfall >= loss.value_at_risk - 1e-12


class TestParametric:
    def test_normal_var_and_es(self) -> None:
        # moyenne 0,1 %, écart-type 2 % : z = 1,644854 ; VaR = 1,644854 x 0,02 - 0,001 = 0,031897
        # ES = 0,02 x φ(z) / 0,05 - 0,001 = 0,02 x 0,103136 / 0,05 - 0,001 = 0,040254
        spread = 0.02 / math.sqrt(2)  # deux rendements ± écart : écart-type (n - 1) de 2 %
        returns = np.array([0.001 + spread, 0.001 - spread])

        loss = parametric_loss(returns)

        assert loss.value_at_risk == pytest.approx(0.031897, abs=1e-6)
        assert loss.expected_shortfall == pytest.approx(0.040254, abs=1e-6)


class TestMonteCarlo:
    @staticmethod
    def normal_returns(size: int, seed: int) -> np.ndarray:
        return np.random.default_rng(seed).normal(0.0005, 0.015, size)

    def test_one_instrument_matches_the_normal_formula(self) -> None:
        # Une seule position : la VaR simulée tend vers la VaR paramétrique x l'exposition
        returns = self.normal_returns(252, seed=7)
        expected = parametric_loss(returns).value_at_risk * 10_000

        simulated = monte_carlo_loss(returns.reshape(-1, 1), np.array([10_000.0]))

        assert simulated.value_at_risk == pytest.approx(expected, rel=0.03)
        assert simulated.expected_shortfall > simulated.value_at_risk

    def test_the_fixed_seed_gives_the_same_result_every_time(self) -> None:
        returns = np.column_stack([self.normal_returns(252, 1), self.normal_returns(252, 2)])
        exposures = np.array([6_000.0, 4_000.0])

        assert monte_carlo_loss(returns, exposures) == monte_carlo_loss(returns, exposures)

    def test_two_instruments_that_move_together_are_one_risk(self) -> None:
        # Covariance seulement semi-définie (Cholesky impossible) : même résultat qu'une position
        returns = self.normal_returns(252, seed=3)
        both = np.column_stack([returns, returns])
        together = monte_carlo_loss(both, np.array([5_000.0, 5_000.0]))
        alone = monte_carlo_loss(returns.reshape(-1, 1), np.array([10_000.0]))

        assert together.value_at_risk == pytest.approx(alone.value_at_risk, rel=0.03)

    def test_diversification_lowers_the_var(self) -> None:
        independent = np.column_stack([self.normal_returns(252, 11), self.normal_returns(252, 12)])
        diversified = monte_carlo_loss(independent, np.array([5_000.0, 5_000.0]))
        concentrated = monte_carlo_loss(independent[:, :1], np.array([10_000.0]))

        assert diversified.value_at_risk < concentrated.value_at_risk
