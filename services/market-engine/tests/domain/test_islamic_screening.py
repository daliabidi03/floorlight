"""Le filtre de conformité islamique (EXT-05, F-EXT-10), avec des exemples à la main."""

from decimal import Decimal

import pytest

from app.domain.instrument import AssetClass
from app.domain.islamic_screening import (
    CompanyBalance,
    ScreeningThresholds,
    Verdict,
    screen,
)
from app.domain.sector_taxonomy import Sector

SEUILS = ScreeningThresholds()


def bilan(debt: int, cash: int, market_cap: int = 1000) -> CompanyBalance:
    return CompanyBalance(Decimal(debt), Decimal(cash), Decimal(market_cap))


def test_debt_and_cash_within_the_thresholds_are_compliant() -> None:
    # 200 / 1 000 = 20 % de dette, 100 / 1 000 = 10 % de liquidités
    result = screen(AssetClass.EQUITY, Sector.CONSUMER_STAPLES, bilan(200, 100), SEUILS)

    assert result.verdict is Verdict.COMPLIANT
    assert result.debt_share == Decimal("0.2")
    assert result.cash_share == Decimal("0.1")


def test_reaching_a_threshold_is_already_too_much() -> None:
    """Norme 21 de l'AAOIFI, décision du 07/11/2026 : strictement moins de 30 %."""
    at_the_limit = screen(AssetClass.EQUITY, Sector.ENERGY, bilan(300, 100), SEUILS)
    just_under = screen(AssetClass.EQUITY, Sector.ENERGY, bilan(299, 299), SEUILS)

    assert at_the_limit.verdict is Verdict.NON_COMPLIANT
    assert just_under.verdict is Verdict.COMPLIANT


def test_the_default_thresholds_are_those_of_the_standard() -> None:
    assert SEUILS.max_debt_share == Decimal("0.30")
    assert SEUILS.max_cash_share == Decimal("0.30")
    assert SEUILS.max_non_compliant_revenue_share == Decimal("0.05")


def test_non_compliant_revenue_is_said_not_measured_when_unknown() -> None:
    result = screen(AssetClass.EQUITY, Sector.ENERGY, bilan(100, 100), SEUILS)

    assert result.verdict is Verdict.COMPLIANT
    assert result.non_compliant_revenue_share is None
    assert "non mesurés" in result.reason


def test_too_much_non_compliant_revenue_is_refused() -> None:
    balance = CompanyBalance(Decimal(100), Decimal(100), Decimal(1000), Decimal("0.05"))

    result = screen(AssetClass.EQUITY, Sector.ENERGY, balance, SEUILS)

    assert result.verdict is Verdict.NON_COMPLIANT
    assert result.non_compliant_revenue_share == Decimal("0.05")


def test_measured_revenue_under_the_threshold_is_compliant() -> None:
    balance = CompanyBalance(Decimal(100), Decimal(100), Decimal(1000), Decimal("0.04"))

    result = screen(AssetClass.EQUITY, Sector.ENERGY, balance, SEUILS)

    assert result.verdict is Verdict.COMPLIANT
    assert "revenus sous les seuils" in result.reason


def test_too_much_debt_is_refused() -> None:
    result = screen(AssetClass.EQUITY, Sector.INDUSTRIALS, bilan(301, 0), SEUILS)

    assert result.verdict is Verdict.NON_COMPLIANT
    assert "dette" in result.reason


def test_too_much_cash_is_refused() -> None:
    result = screen(AssetClass.EQUITY, Sector.INDUSTRIALS, bilan(0, 400), SEUILS)

    assert result.verdict is Verdict.NON_COMPLIANT
    assert "liquidités" in result.reason


def test_the_thresholds_can_be_tightened() -> None:
    strict = ScreeningThresholds(Decimal("0.10"), Decimal("0.10"))

    result = screen(AssetClass.EQUITY, Sector.INDUSTRIALS, bilan(200, 0), strict)

    assert result.verdict is Verdict.NON_COMPLIANT


def test_a_conventional_bank_is_excluded_whatever_its_balance() -> None:
    result = screen(AssetClass.EQUITY, Sector.FINANCIALS, bilan(0, 0), SEUILS)

    assert result.verdict is Verdict.NON_COMPLIANT


def test_a_conventional_bond_is_excluded() -> None:
    assert screen(AssetClass.BOND, None, None, SEUILS).verdict is Verdict.NON_COMPLIANT


@pytest.mark.parametrize("asset_class", [AssetClass.COMMODITY, AssetClass.FOREX, AssetClass.INDEX])
def test_the_filter_says_nothing_of_other_classes(asset_class: AssetClass) -> None:
    assert screen(asset_class, None, None, SEUILS).verdict is Verdict.NOT_ASSESSED


def test_without_a_balance_nothing_is_concluded() -> None:
    result = screen(AssetClass.EQUITY, Sector.ENERGY, None, SEUILS)

    assert result.verdict is Verdict.NOT_ASSESSED
    assert result.debt_share is None


def test_an_unknown_sector_is_not_assessed() -> None:
    assert screen(AssetClass.EQUITY, None, bilan(0, 0), SEUILS).verdict is Verdict.NOT_ASSESSED


def test_the_revenue_threshold_stays_within_its_bounds() -> None:
    with pytest.raises(ValueError, match="entre 1 % et 20 %"):
        ScreeningThresholds(max_non_compliant_revenue_share=Decimal("0.30"))


def test_a_threshold_stays_within_its_bounds() -> None:
    with pytest.raises(ValueError, match="entre 5 % et 50 %"):
        ScreeningThresholds(Decimal("0.60"))
