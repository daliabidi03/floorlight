"""Indicateurs de risque d'une série (F-RSK-01, F-RSK-05 à F-RSK-09), sur des exemples calculés à la
main (docs/formules.md)."""

import math

import numpy as np
import pytest
from hypothesis import given
from hypothesis import strategies as st

from app.domain.risk_metrics import (
    annualized_volatility,
    beta,
    correlation_matrix,
    herfindahl_index,
    max_drawdown,
    period_return,
    sharpe_ratio,
    simple_returns,
    sortino_ratio,
)

# 100 → 110 → 99 → 108,9 : +10 %, -10 %, +10 %
VALUES = [100.0, 110.0, 99.0, 108.9]
RISK_FREE_RATE = 0.0252  # 2,52 % par an, soit 0,01 % par séance


class TestReturnsAndVolatility:
    def test_simple_returns_and_period_return(self) -> None:
        assert simple_returns(VALUES) == pytest.approx([0.10, -0.10, 0.10])
        assert period_return(VALUES) == pytest.approx(0.089)

    def test_volatility_is_the_sample_deviation_times_root_252(self) -> None:
        # moyenne 0,0333 ; écarts² 0,004444 + 0,017778 + 0,004444 = 0,026667 ; / 2 → s = 0,115470
        # x √252 = 15,874508 → 1,833030
        assert annualized_volatility(simple_returns(VALUES)) == pytest.approx(1.833030, abs=1e-6)

    def test_one_return_has_no_volatility(self) -> None:
        assert annualized_volatility(np.array([0.01])) is None


class TestRiskAdjustedReturns:
    def test_sharpe_ratio(self) -> None:
        # (0,033333 x 252 - 0,0252) / 1,833030 = 8,3748 / 1,833030 = 4,568828
        assert sharpe_ratio(simple_returns(VALUES), RISK_FREE_RATE) == pytest.approx(
            4.568828, abs=1e-6
        )

    def test_sortino_ratio_counts_only_the_days_below_the_risk_free_rate(self) -> None:
        # seul -10 % passe sous 0,01 % : écart -0,1001 ; √(0,1001² / 3) = 0,057793
        # x √252 = 0,917432
        # 8,3748 / 0,917432 = 9,128527
        assert sortino_ratio(simple_returns(VALUES), RISK_FREE_RATE) == pytest.approx(
            9.128527, abs=1e-6
        )

    def test_without_variation_there_is_no_ratio(self) -> None:
        flat = np.array([0.001, 0.001, 0.001])
        assert sharpe_ratio(flat, RISK_FREE_RATE) is None
        assert sortino_ratio(flat, 0.0) is None


class TestDrawdown:
    def test_the_deepest_fall_from_a_peak(self) -> None:
        # 120 → 90 : -25 % ; 130 → 104 : -20 % → 25 %
        assert max_drawdown([100.0, 120.0, 90.0, 130.0, 104.0]) == pytest.approx(0.25)

    def test_a_rising_series_has_no_drawdown(self) -> None:
        assert max_drawdown([100.0, 101.0, 105.0]) == 0.0


class TestBeta:
    def test_beta_is_the_covariance_over_the_benchmark_variance(self) -> None:
        # écarts : actif 0,01 -0,02 0,02 -0,01 ; indice 0,005 -0,015 0,015 -0,005
        # Σ produits 0,0007 ; Σ carrés de l'indice 0,0005 → β = 1,4
        asset = np.array([0.02, -0.01, 0.03, 0.00])
        benchmark = np.array([0.01, -0.01, 0.02, 0.00])
        assert beta(asset, benchmark) == pytest.approx(1.4)

    def test_a_flat_benchmark_gives_no_beta(self) -> None:
        assert beta(np.array([0.01, 0.02]), np.array([0.0, 0.0])) is None


class TestConcentration:
    def test_herfindahl_index_of_three_positions(self) -> None:
        # parts 50 %, 30 %, 20 % : 0,25 + 0,09 + 0,04 = 0,38 (≈ 2,6 positions de même taille)
        assert herfindahl_index([5_000.0, 3_000.0, 2_000.0]) == pytest.approx(0.38)

    def test_no_position_has_no_concentration(self) -> None:
        assert herfindahl_index([]) is None

    @given(st.lists(st.floats(min_value=1, max_value=1e9), min_size=1, max_size=30))
    def test_the_index_lies_between_one_over_n_and_one(self, values: list[float]) -> None:
        index = herfindahl_index(values)
        assert index is not None
        assert 1 / len(values) - 1e-12 <= index <= 1 + 1e-12


class TestCorrelation:
    def test_pearson_correlations_with_an_undefined_flat_series(self) -> None:
        returns = np.array(
            [
                [0.01, -0.02, 0.0],
                [0.02, -0.04, 0.0],
                [-0.01, 0.02, 0.0],
            ]
        )
        matrix = correlation_matrix(returns)

        assert matrix[0][0] == 1.0
        assert matrix[0][1] == pytest.approx(-1.0)
        assert matrix[1][0] == pytest.approx(-1.0)
        assert matrix[0][2] is None
        assert matrix[2][2] is None
        assert all(not math.isnan(value) for row in matrix for value in row if value is not None)
