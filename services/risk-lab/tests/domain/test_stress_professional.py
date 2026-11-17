"""Point de rupture, tornade et risque de crédit de Vasicek (EXT-139, EXT-140, F-ST-20 à 22)."""

import math
from dataclasses import replace

import pytest

from app.domain.bank_panel import Bank, BankProfile, BankType, DataOrigin, IndicatorCode
from app.domain.credit_vasicek import (
    basel_correlation,
    conditional_pd,
    credit_risk,
    return_period,
    through_the_cycle_pd,
)
from app.domain.stress_breaking_point import MULTIPLE_TOLERANCE, breaking_point
from app.domain.stress_chain import CreditSensitivity, project
from app.domain.stress_scenarios import NO_SHOCK, RECESSION, Scenario, ShockVariable
from app.domain.stress_sensitivity import STANDARD_SHOCKS, tornado

# Sans effet macroéconomique : seuls les chocs directs comptent, le calcul se fait à la main
NO_MACRO = CreditSensitivity(gdp_growth=0.0, unemployment=0.0, policy_rate=0.0)
WITH_MACRO = CreditSensitivity(gdp_growth=-0.009, unemployment=0.075, policy_rate=0.0)
# Fonds propres 100, actifs pondérés 800 : solvabilité de 12,5 % ; couverture des impayés de 50 %
PROFILE = BankProfile(
    total_assets=1_200.0,
    financing=800.0,
    securities=200.0,
    liquid_assets=100.0,
    demand_deposits=300.0,
    term_deposits=600.0,
    participatory_deposits=0.0,
    equity=100.0,
    risk_weighted_assets=800.0,
    net_margin=40.0,
    fees=10.0,
    other_income=5.0,
    operating_expenses=25.0,
    provisions=8.0,
    net_income=12.0,
    npl_amount=100.0,
    npl_reserves=50.0,
    exposures=1_000.0,
)
BANK = Bank("TEST", "Banque d'essai", BankType.CONVENTIONAL, DataOrigin.SYNTHETIC, PROFILE, ())
ONE_POINT_OF_DEFAULTS = Scenario(
    "TEST", "Essai", "", {ShockVariable.DEFAULT_RATE: (1.0,)}, horizon=1
)


class TestBreakingPoint:
    def test_four_times_the_scenario_by_hand(self) -> None:
        # 1 point de défauts coûte 10 x 50 % = 5 ; il faut perdre 20 pour passer de 12,5 % à 10 %
        point = breaking_point(BANK, ONE_POINT_OF_DEFAULTS, NO_MACRO)

        assert point.multiple == pytest.approx(4.0, abs=MULTIPLE_TOLERANCE)
        assert point.starting_solvency == pytest.approx(0.125)
        assert not point.is_already_below

    def test_a_bank_already_below_the_minimum_has_no_multiple_to_find(self) -> None:
        weak = replace(BANK, profile=replace(PROFILE, equity=70.0))

        point = breaking_point(weak, ONE_POINT_OF_DEFAULTS, NO_MACRO)

        assert point.is_already_below
        assert point.multiple == 0.0

    def test_a_bank_that_resists_eight_times_the_scenario_says_so(self) -> None:
        tiny = Scenario("TEST", "Essai", "", {ShockVariable.REVENUE: (-1.0,)}, horizon=1)

        assert breaking_point(BANK, tiny, NO_MACRO).multiple is None

    def test_the_multiple_brings_solvency_to_the_threshold(self) -> None:
        point = breaking_point(BANK, RECESSION, WITH_MACRO)

        assert point.multiple is not None
        at_multiple = project(BANK, RECESSION.scaled(point.multiple), WITH_MACRO)
        lowest = min(year.indicators[IndicatorCode.SOLVENCY_RATIO] for year in at_multiple.years)
        assert lowest == pytest.approx(0.10, abs=0.001)


class TestTornado:
    def test_one_point_of_defaults_a_year_by_hand(self) -> None:
        # Trois ans à +1 point : 3 x 5 de pertes, 85 / 800 = 10,625 %, soit -1,875 point
        bars = {bar.variable: bar for bar in tornado(BANK, NO_SHOCK, NO_MACRO)}

        assert bars["DEFAULT_RATE"].adverse_change == pytest.approx(-1.875)
        # Moins de défauts ne reprend pas de provisions : la chaîne est prudente
        assert bars["DEFAULT_RATE"].favourable_change == pytest.approx(0.0)

    def test_every_variable_has_its_bar_the_strongest_first(self) -> None:
        bars = tornado(BANK, RECESSION, WITH_MACRO)

        assert {bar.variable for bar in bars} == {variable.value for variable in STANDARD_SHOCKS}
        sizes = [abs(bar.adverse_change) for bar in bars]
        assert sizes == sorted(sizes, reverse=True)

    def test_an_adverse_shock_never_improves_the_bank(self) -> None:
        for bar in tornado(BANK, RECESSION, WITH_MACRO):
            assert bar.adverse_change <= 1e-9


class TestVasicek:
    def test_the_basel_correlation_by_hand(self) -> None:
        # PD de 1 % : poids (1 - e^-0,5) / (1 - e^-50) = 0,393469 ; 0,12 x 0,3935 + 0,24 x 0,6065
        assert basel_correlation(0.01) == pytest.approx(0.192784, abs=1e-6)
        assert basel_correlation(0.0003) == pytest.approx(0.24, abs=0.002)
        assert basel_correlation(0.5) == pytest.approx(0.12, abs=1e-6)

    def test_the_regulatory_quantile_by_hand(self) -> None:
        # Φ⁻¹(1 %) = -2,326348 ; Φ⁻¹(99,9 %) = 3,090232 ; √rho = 0,439072 ; √(1 - rho) = 0,898452
        # (-2,326348 + 0,439072 x 3,090232) / 0,898452 = -1,079093 ; Φ(-1,079093) = 14,03 %
        assert conditional_pd(0.01, 0.192784, 0.999) == pytest.approx(0.14028, abs=2e-4)

    def test_the_return_period_inverts_vasicek(self) -> None:
        correlation = basel_correlation(0.02)
        one_year_in_forty = conditional_pd(0.02, correlation, 0.975)

        assert return_period(0.02, correlation, one_year_in_forty) == pytest.approx(40.0, rel=1e-6)

    def test_the_starting_pd_comes_from_the_published_balance_sheet(self) -> None:
        # Coût du risque 8 / 1 000 = 0,8 %, taux de perte 50 / 100 = 50 % : PD de 1,6 %
        pd_start, lgd = through_the_cycle_pd(PROFILE)

        assert pd_start == pytest.approx(0.016)
        assert lgd == pytest.approx(0.5)

    def test_expected_loss_of_one_point_of_defaults_by_hand(self) -> None:
        # Créances classées de 10 % à 11 % : 1 / 90 de défauts en plus des 1,6 % habituels,
        # sur 900 d'encours sains, à 50 % de perte : 0,027111 x 0,5 x 900 = 12,2
        risk = credit_risk(project(BANK, ONE_POINT_OF_DEFAULTS, NO_MACRO))

        assert risk.years[0].probability_of_default == pytest.approx(0.016 + 1 / 90)
        assert risk.years[0].expected_loss == pytest.approx(12.2, abs=0.01)
        assert risk.baseline_expected_loss == pytest.approx(0.016 * 0.5 * 900)
        assert risk.years[0].return_period_years > 1

    def test_without_shock_the_year_is_an_ordinary_year(self) -> None:
        # La loi de Vasicek est asymétrique : une année à la PD moyenne est pire que la médiane.
        # rho(1,6 %) = 0,17392 ; z = Φ⁻¹(1,6 %) x (√(1 - rho) - 1) / √rho = 0,4685 ;
        # 1 / (1 - Φ(z)) = 3,13
        risk = credit_risk(project(BANK, NO_SHOCK, NO_MACRO))

        for year in risk.years:
            assert year.probability_of_default == pytest.approx(risk.through_the_cycle_pd)
            assert year.return_period_years == pytest.approx(3.128, abs=0.005)
        assert math.isfinite(risk.regulatory_quantile_loss)
