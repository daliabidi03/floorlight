"""Prix d'une obligation : exemples calculés à la main (docs/formules.md)."""

import math
from collections.abc import Callable
from datetime import date

import pytest

from app.domain.bond_pricing import (
    FixedRateBond,
    accrued_interest,
    add_months,
    clean_price,
    coupon_dates_after,
    dirty_price,
    macaulay_duration,
    modified_duration,
    previous_coupon_date,
    year_fraction,
    yield_to_maturity,
)


def flat(rate: float) -> Callable[[float], float]:
    """Courbe plate : le même taux zéro pour toutes les maturités."""
    return lambda _time: rate


ANNUAL_4_PERCENT = FixedRateBond(coupon_rate=0.04, maturity=date(2027, 1, 1), coupon_frequency=1)
SEMIANNUAL_3_PERCENT = FixedRateBond(0.03, date(2030, 11, 15), 2)


def test_months_are_added_without_overflowing_the_month() -> None:
    assert add_months(date(2026, 8, 31), 6) == date(2027, 2, 28)
    assert add_months(date(2035, 11, 15), -6) == date(2035, 5, 15)
    assert add_months(date(2026, 1, 31), -2) == date(2025, 11, 30)


def test_remaining_coupons_go_back_from_maturity() -> None:
    assert coupon_dates_after(SEMIANNUAL_3_PERCENT, date(2029, 8, 15)) == [
        date(2029, 11, 15),
        date(2030, 5, 15),
        date(2030, 11, 15),
    ]
    assert previous_coupon_date(SEMIANNUAL_3_PERCENT, date(2029, 8, 15)) == date(2029, 5, 15)


def test_a_matured_bond_has_no_cash_flow_left() -> None:
    assert coupon_dates_after(ANNUAL_4_PERCENT, date(2027, 1, 1)) == []
    assert dirty_price(ANNUAL_4_PERCENT, date(2027, 1, 2), flat(0.04)) == 0.0


def test_dirty_price_of_a_two_year_bond_on_a_flat_curve() -> None:
    # Du 01/01/2025 : coupon dans 365 j (t = 1), coupon + nominal dans 730 j (t = 2).
    # 4 · e^-0,04 + 104 · e^-0,08 = 3,843 158 + 96,004 100 = 99,847 257
    price = dirty_price(ANNUAL_4_PERCENT, date(2025, 1, 1), flat(0.04))

    assert price == pytest.approx(4 * math.exp(-0.04) + 104 * math.exp(-0.08))
    assert price == pytest.approx(99.847257, abs=1e-6)


def test_on_a_coupon_date_nothing_has_accrued_and_clean_equals_dirty() -> None:
    settlement = date(2025, 1, 1)
    assert accrued_interest(ANNUAL_4_PERCENT, settlement) == 0.0
    assert clean_price(ANNUAL_4_PERCENT, settlement, flat(0.04)) == pytest.approx(
        99.847257, abs=1e-6
    )


def test_accrued_interest_is_the_elapsed_share_of_the_coupon() -> None:
    # Coupon semestriel de 1,5 ; du 15/05 au 15/08 : 92 jours sur 184 → 0,75.
    assert accrued_interest(SEMIANNUAL_3_PERCENT, date(2029, 8, 15)) == pytest.approx(0.75)


def test_a_credit_spread_lowers_the_price() -> None:
    # 75 points de base de plus : 4 · e^-0,0475 + 104 · e^-0,095 = 3,814 + 94,575 = 98,389 < 99,847
    with_spread = dirty_price(ANNUAL_4_PERCENT, date(2025, 1, 1), flat(0.04), credit_spread_bps=75)

    assert with_spread == pytest.approx(4 * math.exp(-0.0475) + 104 * math.exp(-0.095))
    assert with_spread < dirty_price(ANNUAL_4_PERCENT, date(2025, 1, 1), flat(0.04))


def test_price_falls_when_rates_rise() -> None:
    settlement = date(2026, 10, 27)
    low = clean_price(SEMIANNUAL_3_PERCENT, settlement, flat(0.03))
    high = clean_price(SEMIANNUAL_3_PERCENT, settlement, flat(0.04))

    assert high < low


def test_unusual_coupon_frequencies_are_refused() -> None:
    with pytest.raises(ValueError, match="fréquence"):
        FixedRateBond(0.04, date(2030, 1, 1), 3)


class TestYieldToMaturity:
    def test_a_two_year_bond_bought_below_par(self) -> None:
        # Coupon annuel de 4 %, échéance dans 2 ans pile (365 + 365 jours), acheté 98 un jour
        # de coupon : 4 / (1 + y) + 104 / (1 + y)² = 98. Avec v = 1 / (1 + y) :
        # 104 v² + 4 v - 98 = 0, v = (-4 + √40 784) / 208 = 0,951 685 → y = 5,076 78 %
        bond = FixedRateBond(coupon_rate=0.04, maturity=date(2028, 1, 15), coupon_frequency=1)

        assert yield_to_maturity(bond, date(2026, 1, 15), 98.0) == pytest.approx(
            0.0507678009, abs=1e-9
        )

    def test_at_par_an_annual_bond_yields_its_coupon(self) -> None:
        bond = FixedRateBond(coupon_rate=0.04, maturity=date(2028, 1, 15), coupon_frequency=1)

        assert yield_to_maturity(bond, date(2026, 1, 15), 100.0) == pytest.approx(0.04, abs=1e-9)

    def test_semi_annual_coupons_paid_earlier_yield_a_bit_more_per_year(self) -> None:
        # Deux demi-coupons de 2,125 réinvestis : (1 + 0,0425 / 2)² - 1 = 4,2952 % par an
        bond = FixedRateBond(coupon_rate=0.0425, maturity=date(2035, 11, 15), coupon_frequency=2)

        rate = yield_to_maturity(bond, date(2025, 11, 15), 100.0)

        assert rate == pytest.approx(0.042952, abs=2e-4)
        assert rate > 0.0425

    def test_a_lower_price_means_a_higher_yield(self) -> None:
        bond = FixedRateBond(coupon_rate=0.03, maturity=date(2036, 5, 25), coupon_frequency=1)
        prices = [80.0, 90.865, 100.0, 110.0]

        yields = [yield_to_maturity(bond, date(2026, 10, 27), price) for price in prices]

        assert yields == sorted(yields, reverse=True)

    def test_the_accrued_coupon_is_added_to_the_quoted_price(self) -> None:
        # Entre deux coupons, l'acheteur paie aussi le coupon couru : sans lui, le rendement
        # serait surestimé
        bond = FixedRateBond(coupon_rate=0.04, maturity=date(2028, 1, 15), coupon_frequency=1)
        settlement = date(2026, 7, 15)
        dirty = 98.0 + accrued_interest(bond, settlement)

        rate = yield_to_maturity(bond, settlement, 98.0)

        flows = [(year_fraction(settlement, date(2027, 1, 15)), 4.0)]
        flows.append((year_fraction(settlement, date(2028, 1, 15)), 104.0))
        assert sum(amount * (1 + rate) ** -time for time, amount in flows) == pytest.approx(dirty)

    def test_a_matured_bond_has_no_yield(self) -> None:
        bond = FixedRateBond(coupon_rate=0.04, maturity=date(2026, 1, 15), coupon_frequency=1)

        with pytest.raises(ValueError, match="échue"):
            yield_to_maturity(bond, date(2026, 1, 15), 100.0)

    def test_an_absurd_price_is_refused(self) -> None:
        bond = FixedRateBond(coupon_rate=0.04, maturity=date(2028, 1, 15), coupon_frequency=1)

        with pytest.raises(ValueError, match="hors des rendements possibles"):
            yield_to_maturity(bond, date(2026, 1, 15), 1000.0)


class TestDuration:
    """F-RSK-10 : 2 ans, coupon annuel 5 %, acheté au pair un jour de coupon (rendement 5 %)."""

    BOND = FixedRateBond(coupon_rate=0.05, maturity=date(2027, 1, 1), coupon_frequency=1)
    SETTLEMENT = date(2025, 1, 1)

    def test_macaulay_duration_is_the_weighted_mean_date_of_the_flows(self) -> None:
        # 5 / 1,05 = 4,761905 à 1 an ; 105 / 1,05² = 95,238095 à 2 ans ; prix 100
        # D = (1 x 4,761905 + 2 x 95,238095) / 100 = 1,952381 an
        rate = yield_to_maturity(self.BOND, self.SETTLEMENT, 100.0)

        assert rate == pytest.approx(0.05)
        assert macaulay_duration(self.BOND, self.SETTLEMENT, rate) == pytest.approx(
            1.952381, abs=1e-6
        )

    def test_modified_duration_gives_the_price_change_for_one_point_of_rate(self) -> None:
        # D_mod = 1,952381 / 1,05 = 1,859410 : +1 point de taux → prix ≈ -1,86 %
        modified = modified_duration(self.BOND, self.SETTLEMENT, 0.05)
        assert modified == pytest.approx(1.859410, abs=1e-6)

        def price_at(rate: float) -> float:
            return 5 / (1 + rate) + 105 / (1 + rate) ** 2

        exact_change = price_at(0.0501) / price_at(0.05) - 1
        assert exact_change == pytest.approx(-modified * 0.0001, rel=1e-3)

    def test_a_zero_coupon_bond_lasts_until_its_maturity(self) -> None:
        zero = FixedRateBond(coupon_rate=0.0, maturity=date(2027, 1, 1), coupon_frequency=1)
        assert macaulay_duration(zero, self.SETTLEMENT, 0.03) == pytest.approx(2.0)
