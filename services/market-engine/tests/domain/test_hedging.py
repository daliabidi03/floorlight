"""Couverture croisée de variance minimale (F-STR-05, F-STR-06), sur des exemples calculés à la main
(docs/formules.md)."""

import math

import numpy as np
import pytest

from app.domain.hedging import (
    MIN_RETURNS_PER_HALF,
    estimate_hedge,
    hedge_units,
    split_sessions,
    verify_hedge,
)


class TestEstimate:
    def test_ratio_and_correlation_of_the_hand_example(self) -> None:
        # Écarts à la moyenne : A (1, -2, 2, -1) %, B (0,5, -1,5, 1,5, -0,5) %
        # cov = 7/3 ; var B = 5/3 ; var A = 10/3 (en 1e-4) : h* = 1,4 ; rho = 7 / √50 = 0,98995
        estimate = estimate_hedge(
            np.array([0.02, -0.01, 0.03, 0.0]), np.array([0.01, -0.01, 0.02, 0.0])
        )
        assert estimate is not None
        assert estimate.ratio == pytest.approx(1.4)
        assert estimate.correlation == pytest.approx(7 / math.sqrt(50))
        assert estimate.in_sample_effectiveness == pytest.approx(0.98)

    def test_a_proportional_exposure_is_hedged_by_its_proportion(self) -> None:
        hedge_returns = np.array([0.01, -0.02, 0.015, 0.005, -0.01])
        estimate = estimate_hedge(0.8 * hedge_returns, hedge_returns)
        assert estimate is not None
        assert estimate.ratio == pytest.approx(0.8)
        assert estimate.correlation == pytest.approx(1.0)

    def test_an_opposite_instrument_has_a_negative_ratio(self) -> None:
        hedge_returns = np.array([0.01, -0.02, 0.015, 0.005])
        estimate = estimate_hedge(-0.5 * hedge_returns, hedge_returns)
        assert estimate is not None
        assert estimate.ratio == pytest.approx(-0.5)
        # Négatif : il faut acheter B, pas le vendre
        assert hedge_units(estimate.ratio, 10_000, 50) == -100

    def test_a_flat_series_gives_no_estimate(self) -> None:
        moving = np.array([0.01, -0.01, 0.02])
        assert estimate_hedge(moving, np.zeros(3)) is None
        assert estimate_hedge(np.zeros(3), moving) is None
        assert estimate_hedge(moving, moving[:2]) is None


def test_units_to_sell() -> None:
    # 1,4 x 10 000 / 50 = 280 unités de B
    assert hedge_units(1.4, 10_000, 50) == 280


class TestVerification:
    def test_hand_example(self) -> None:
        # A : 100 → 102 → 100,98 ; 100 unités pour 10 000. B : 50 → 50,5 → 50 ; 280 vendues
        result = verify_hedge(
            np.array([100.0, 102.0, 100.98]), np.array([50.0, 50.5, 50.0]), 10_000, 280
        )
        assert result.unhedged_values == pytest.approx([10_000, 10_200, 10_098])
        # La couverture perd 280 x 0,5 = 140 le deuxième jour, puis revient à 0
        assert result.hedged_values == pytest.approx([10_000, 10_060, 10_098])
        # Variations seules : +200, -102 (variance 2 x 151² = 45 602) ; couvertes : +60, +38 (242)
        assert result.variance_reduction == pytest.approx(1 - 242 / 45_602)
        assert result.unhedged_volatility == pytest.approx(
            math.sqrt(45_602) * math.sqrt(252) / 10_000
        )
        assert result.hedged_volatility == pytest.approx(math.sqrt(242) * math.sqrt(252) / 10_000)
        assert result.unhedged_worst_day == pytest.approx(-102)
        assert result.hedged_worst_day == pytest.approx(38)

    def test_a_bad_hedge_adds_risk(self) -> None:
        # B monte quand A monte, mais on en a acheté (unités négatives) : le risque augmente
        result = verify_hedge(
            np.array([100.0, 102.0, 100.0, 103.0]), np.array([50.0, 51.0, 50.0, 51.5]), 10_000, -200
        )
        assert result.variance_reduction < 0


def test_sessions_are_split_in_two_halves() -> None:
    # 253 séances, 252 rendements : 126 pour estimer, 126 pour vérifier
    split = split_sessions(253)
    assert split is not None
    assert split.middle == 126
    assert split_sessions(2 * MIN_RETURNS_PER_HALF + 1) is not None
    assert split_sessions(2 * MIN_RETURNS_PER_HALF) is None
