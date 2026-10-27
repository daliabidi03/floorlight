"""Modèles de prix : exemples calculés à la main (docs/formules.md) et propriétés générales."""

import math

import numpy as np
import pytest
from hypothesis import given
from hypothesis import strategies as st

from app.domain.price_models import (
    cholesky_factor,
    correlated_shocks,
    fit_common_decay_time,
    fit_nelson_siegel,
    gbm_step,
    merton_jump_compensator,
    merton_step,
    nelson_siegel_yield,
    ornstein_uhlenbeck_step,
)


class TestGeometricBrownianMotion:
    def test_without_shock_the_price_grows_at_the_drift_minus_half_the_variance(self) -> None:
        # 100 · exp((0,05 - 0,2²/2) · 1) = 100 · e^0,03 = 103,045 453…
        assert gbm_step(100, 0.05, 0.20, 1.0, 0.0) == pytest.approx(103.0454534)

    def test_a_positive_shock_adds_sigma_root_dt(self) -> None:
        # 100 · exp(0,03 + 0,2 · 1 · 1) = 100 · e^0,23 = 125,860 000…
        assert gbm_step(100, 0.05, 0.20, 1.0, 1.0) == pytest.approx(125.8600009)

    def test_a_quarter_with_a_negative_shock(self) -> None:
        # 100 · exp(0,03 · 0,25 - 0,2 · √0,25) = 100 · e^-0,0925 = 91,164 92…
        assert gbm_step(100, 0.05, 0.20, 0.25, -1.0) == pytest.approx(91.16492, abs=1e-5)

    @given(
        price=st.floats(0.01, 1e6),
        drift=st.floats(-1, 1),
        volatility=st.floats(0.0, 2.0),
        shock=st.floats(-8, 8),
    )
    def test_a_price_never_becomes_negative(
        self, price: float, drift: float, volatility: float, shock: float
    ) -> None:
        assert gbm_step(price, drift, volatility, 1 / 252, shock) > 0


class TestMertonJumpDiffusion:
    def test_the_compensator_is_the_mean_relative_jump(self) -> None:
        # exp(-0,03 + 0,05²/2) - 1 = e^-0,02875 - 1 = 0,971 659 35 - 1 = -0,028 340 65
        assert merton_jump_compensator(-0.03, 0.05) == pytest.approx(-0.0283407, abs=1e-7)

    def test_without_jump_the_compensator_raises_the_drift(self) -> None:
        # Sauts attendus en baisse (κ < 0) : la diffusion monte d'autant, la moyenne reste μ.
        # 100 · exp(0,03 + 1 · 0,028 340 65) = 100 · e^0,058 340 65 = 106,007 6…
        price = merton_step(100, 0.05, 0.20, 1.0, -0.03, 0.05, 1.0, 0.0, [])
        assert price == pytest.approx(106.0076, abs=1e-4)

    def test_a_jump_multiplies_the_price_by_its_exponential(self) -> None:
        # Un saut de -10 % en log : 106,007 6 · e^-0,1 = 95,919 6…
        price = merton_step(100, 0.05, 0.20, 1.0, -0.03, 0.05, 1.0, 0.0, [-0.10])
        assert price == pytest.approx(95.9196, abs=1e-4)

    def test_without_jump_intensity_it_is_a_gbm(self) -> None:
        assert merton_step(100, 0.05, 0.2, 0.0, -0.03, 0.05, 0.5, 0.7, []) == pytest.approx(
            gbm_step(100, 0.05, 0.2, 0.5, 0.7)
        )


class TestOrnsteinUhlenbeck:
    def test_without_shock_the_value_moves_toward_its_long_term_mean(self) -> None:
        # 0,03 + (0,05 - 0,03) · e^-0,5 = 0,03 + 0,02 · 0,606 531 = 0,042 130 6
        assert ornstein_uhlenbeck_step(0.05, 0.5, 0.03, 0.01, 1.0, 0.0) == pytest.approx(0.0421306)

    def test_the_shock_is_scaled_by_the_exact_standard_deviation(self) -> None:
        # + 0,01 · √((1 - e^-1) / (2 · 0,5)) = 0,01 · √0,632 121 = 0,007 950 6
        assert ornstein_uhlenbeck_step(0.05, 0.5, 0.03, 0.01, 1.0, 1.0) == pytest.approx(0.0500812)

    @given(start=st.floats(-0.1, 0.2), mean=st.floats(-0.05, 0.1))
    def test_without_volatility_it_always_gets_closer_to_the_mean(
        self, start: float, mean: float
    ) -> None:
        after = ornstein_uhlenbeck_step(start, 0.8, mean, 0.0, 0.1, 0.0)
        assert abs(after - mean) <= abs(start - mean)


class TestNelsonSiegel:
    def test_two_year_yield_computed_by_hand(self) -> None:
        # β0 = 5 %, β1 = -2 %, β2 = 1 %, τ = 2 ; m = 2 : (1 - e^-1)/1 = 0,632 121 ;
        # 0,05 - 0,02 · 0,632 121 + 0,01 · (0,632 121 - 0,367 879) = 0,040 000
        assert nelson_siegel_yield(2.0, 0.05, -0.02, 0.01, 2.0) == pytest.approx(0.04, abs=1e-6)

    def test_the_short_end_is_level_plus_slope_and_the_long_end_is_the_level(self) -> None:
        assert nelson_siegel_yield(0.0, 0.05, -0.02, 0.01, 2.0) == pytest.approx(0.03)
        assert nelson_siegel_yield(1000.0, 0.05, -0.02, 0.01, 2.0) == pytest.approx(0.05, abs=1e-4)

    def test_fitting_recovers_known_parameters(self) -> None:
        maturities = [0.25, 0.5, 1, 2, 3, 5, 7, 10, 20, 30]
        yields = [nelson_siegel_yield(m, 0.045, -0.015, 0.02, 1.5) for m in maturities]

        level, slope, curvature, decay_time = fit_nelson_siegel(maturities, yields)

        assert (level, slope, curvature, decay_time) == pytest.approx(
            (0.045, -0.015, 0.02, 1.5), abs=1e-6
        )

    def test_one_decay_time_is_found_for_a_whole_history(self) -> None:
        # Trois jours générés avec τ = 2,5 ; le 3e n'a pas les mêmes maturités (comme le Trésor,
        # qui a ajouté le 2 mois en 2018). Le τ commun est retrouvé exactement.
        maturities = [0.25, 1, 2, 5, 10, 30]
        other_maturities = [1 / 6, 0.5, 1, 3, 7, 20]
        days = [
            (maturities, [nelson_siegel_yield(m, 0.045, -0.015, 0.02, 2.5) for m in maturities]),
            (maturities, [nelson_siegel_yield(m, 0.047, -0.020, 0.01, 2.5) for m in maturities]),
            (
                other_maturities,
                [nelson_siegel_yield(m, 0.040, 0.005, -0.01, 2.5) for m in other_maturities],
            ),
        ]

        assert fit_common_decay_time(days) == pytest.approx(2.5)


class TestCholesky:
    def test_two_assets_correlated_at_fifty_percent(self) -> None:
        # L = [[1, 0], [0,5, √0,75]] ; L · [1, 1] = [1 ; 0,5 + 0,866 025] = [1 ; 1,366 025]
        factor = cholesky_factor(np.array([[1.0, 0.5], [0.5, 1.0]]))

        assert factor == pytest.approx(np.array([[1.0, 0.0], [0.5, math.sqrt(0.75)]]))
        assert correlated_shocks(factor, np.array([1.0, 1.0])) == pytest.approx([1.0, 1.3660254])

    def test_inconsistent_correlations_are_refused(self) -> None:
        # A et B très liés, A et C aussi, mais B et C opposés : impossible.
        impossible = np.array([[1.0, 0.9, 0.9], [0.9, 1.0, -0.9], [0.9, -0.9, 1.0]])
        with pytest.raises(ValueError, match="définie positive"):
            cholesky_factor(impossible)

    def test_a_matrix_that_is_not_a_correlation_matrix_is_refused(self) -> None:
        with pytest.raises(ValueError, match="symétrique"):
            cholesky_factor(np.array([[1.0, 0.2], [0.3, 1.0]]))
        with pytest.raises(ValueError, match="diagonale"):
            cholesky_factor(np.array([[2.0, 0.0], [0.0, 1.0]]))

    def test_simulated_shocks_have_the_target_correlation(self) -> None:
        target = np.array([[1.0, 0.7, -0.3], [0.7, 1.0, 0.0], [-0.3, 0.0, 1.0]])
        factor = cholesky_factor(target)
        independent = np.random.default_rng(seed=7).standard_normal((3, 50_000))

        empirical = np.corrcoef(correlated_shocks(factor, independent))

        assert empirical == pytest.approx(target, abs=0.02)
