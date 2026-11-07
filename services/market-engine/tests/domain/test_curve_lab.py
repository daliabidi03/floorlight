"""Le laboratoire de courbe (EXT-06, F-EXT-11), avec des exemples calculés à la main."""

import math
from datetime import date

import pytest

from app.domain.bond_pricing import FixedRateBond
from app.domain.curve_lab import (
    MATURITIES,
    NelsonSiegelCurve,
    VasicekCurve,
    price_on_curve,
)

SETTLEMENT = date(2026, 1, 1)
# Un coupon annuel de 5 %, remboursé dans 2 ans
BOND = FixedRateBond(coupon_rate=0.05, maturity=date(2028, 1, 1), coupon_frequency=1)


def test_a_flat_nelson_siegel_curve_stays_at_its_level() -> None:
    curve = NelsonSiegelCurve(0.04, 0.0, 0.0, 2.0)

    assert curve.zero_rate(10) == pytest.approx(0.04)


def test_nelson_siegel_starts_at_level_plus_slope() -> None:
    curve = NelsonSiegelCurve(0.04, -0.01, 0.0, 2.0)

    assert curve.zero_rate(0) == pytest.approx(0.03)
    assert curve.zero_rate(1_000) == pytest.approx(0.04, abs=1e-4)


def test_vasicek_starts_at_the_short_rate() -> None:
    curve = VasicekCurve(0.3, 0.05, 0.01, 0.02)

    assert curve.zero_rate(0) == pytest.approx(0.02)


def test_vasicek_without_volatility_by_hand() -> None:
    """sigma = 0, a = 1, b = 5 %, r = 3 %, t = 1 : R = 5 % + (3 % - 5 %) x 0,63212 = 3,7358 %."""
    curve = VasicekCurve(1.0, 0.05, 0.0, 0.03)

    assert curve.zero_rate(1) == pytest.approx(0.05 - 0.02 * (1 - math.exp(-1)))
    assert curve.zero_rate(1) == pytest.approx(0.037358, abs=1e-6)


def test_vasicek_tends_to_its_long_rate_less_the_convexity() -> None:
    """R∞ = b - sigma²/(2a²) = 5 % - 0,0001 / 0,18 = 4,9444 %."""
    curve = VasicekCurve(0.3, 0.05, 0.01, 0.02)

    assert curve.zero_rate(10_000) == pytest.approx(0.05 - 0.0001 / 0.18, abs=1e-3)


def test_a_bond_on_a_flat_curve_by_hand() -> None:
    """Taux 5 %, flux 5 à 1 an et 105 à 2 ans : 5 e^(-0,05) + 105 e^(-0,10) = 99,7650."""
    result = price_on_curve(BOND, SETTLEMENT, NelsonSiegelCurve(0.05, 0, 0, 2).zero_rate, 0)

    assert result.clean_price == pytest.approx(5 * math.exp(-0.05) + 105 * math.exp(-0.1), abs=1e-3)
    assert result.clean_price == pytest.approx(99.765, abs=1e-2)


def test_a_higher_curve_lowers_the_price() -> None:
    low = price_on_curve(BOND, SETTLEMENT, NelsonSiegelCurve(0.03, 0, 0, 2).zero_rate, 0)
    high = price_on_curve(BOND, SETTLEMENT, NelsonSiegelCurve(0.06, 0, 0, 2).zero_rate, 0)

    assert high.clean_price < low.clean_price


def test_a_credit_spread_lowers_the_price() -> None:
    plain = price_on_curve(BOND, SETTLEMENT, NelsonSiegelCurve(0.05, 0, 0, 2).zero_rate, 0)
    spread = price_on_curve(BOND, SETTLEMENT, NelsonSiegelCurve(0.05, 0, 0, 2).zero_rate, 100)

    assert spread.clean_price < plain.clean_price


def test_the_pricing_gives_one_rate_per_maturity() -> None:
    result = price_on_curve(BOND, SETTLEMENT, VasicekCurve(0.3, 0.05, 0.01, 0.02).zero_rate, 0)

    assert len(result.rates) == len(MATURITIES)


@pytest.mark.parametrize(
    "build",
    [
        lambda: NelsonSiegelCurve(0.04, 0, 0, 0),
        lambda: VasicekCurve(0, 0.05, 0.01, 0.02),
        lambda: VasicekCurve(0.3, 0.05, -0.01, 0.02),
    ],
)
def test_impossible_parameters_are_refused(build: object) -> None:
    with pytest.raises(ValueError):
        build()  # type: ignore[operator]
