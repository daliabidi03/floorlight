"""La chaîne de calcul : exemples à la main, et les propriétés qu'un stress test doit tenir."""

import pytest
from hypothesis import given, settings
from hypothesis import strategies as st

from app.domain.bank_panel import Bank, BankProfile, BankType, DataOrigin, IndicatorCode
from app.domain.stress_chain import (
    CreditSensitivity,
    StressParameters,
    credit_loss,
    market_loss,
    next_npl_ratio,
    project,
    shared_loss,
)
from app.domain.stress_scenarios import (
    ASSET_QUALITY,
    DEFAULT_WAVE,
    NO_SHOCK,
    PREDEFINED_SCENARIOS,
    RATE_SHOCK,
    RECESSION,
    SIMULTANEOUS_SHOCKS,
    Scenario,
    ShockVariable,
    combine,
    predefined,
)
from app.services.bank_catalogue import load_catalogue

SENSITIVITY = CreditSensitivity(gdp_growth=-0.009, unemployment=0.075, policy_rate=0.0)
PROFILE = BankProfile(
    total_assets=1_200.0,
    financing=800.0,
    securities=200.0,
    liquid_assets=100.0,
    demand_deposits=300.0,
    term_deposits=400.0,
    participatory_deposits=200.0,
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
    ijara=100.0,
    equity_like_financing=50.0,
)


def bank(code: str) -> Bank:
    found = load_catalogue().find(code)
    assert found is not None
    return found


def shock(variable: ShockVariable, *path: float) -> Scenario:
    return Scenario("TEST", "Essai", "", {variable: path}, horizon=max(len(path), 1))


class TestByHand:
    def test_bad_loans_follow_unemployment_growth_and_the_direct_shock(self) -> None:
        scenario = Scenario(
            "TEST",
            "Essai",
            "",
            {
                ShockVariable.UNEMPLOYMENT: (2.0,),
                ShockVariable.GDP_GROWTH: (-4.0,),
                ShockVariable.DEFAULT_RATE: (1.0,),
            },
        )

        # 10 % x exp(0,075 x 2 + 0,009 x 4) + 1 point = 12,044 % + 1 point
        assert next_npl_ratio(0.10, scenario, 0, SENSITIVITY) == pytest.approx(0.13044, abs=1e-5)

    def test_a_credit_loss_takes_the_new_bad_loans_and_the_lost_collateral(self) -> None:
        scenario = shock(ShockVariable.COLLATERAL_VALUE, -20.0)

        # 20 de nouveaux impayés x 60 % de perte ; 100 de stock x 50 % x 20 % de garanties perdues
        assert credit_loss(PROFILE, 0.10, 0.12, scenario, 0) == pytest.approx(12.0 + 10.0)

    def test_a_conventional_bank_loses_on_its_bonds_and_its_shares(self) -> None:
        scenario = Scenario(
            "TEST",
            "Essai",
            "",
            {ShockVariable.POLICY_RATE: (2.0,), ShockVariable.EQUITY_MARKET: (-30.0,)},
        )

        # 200 x 3 ans x 2 points = 12 ; 200 x 10 % x 30 % = 6
        loss = market_loss(PROFILE, BankType.CONVENTIONAL, scenario, 0, StressParameters())
        assert loss == pytest.approx(18.0)

    def test_an_islamic_bank_loses_on_its_equity_like_financing_and_its_leased_goods(self) -> None:
        scenario = Scenario(
            "TEST",
            "Essai",
            "",
            {ShockVariable.EQUITY_MARKET: (-30.0,), ShockVariable.COLLATERAL_VALUE: (-20.0,)},
        )

        # 50 x 30 % = 15 ; 100 x 30 % de valeur résiduelle x 20 % = 6
        loss = market_loss(PROFILE, BankType.ISLAMIC, scenario, 0, StressParameters())
        assert loss == pytest.approx(21.0)

    def test_depositors_share_the_losses_on_what_they_fund(self) -> None:
        # 200 / 800 = 25 % financés par ces dépôts ; 25 % x (1 - 0,35) = 16,25 % absorbés
        borne, absorbed = shared_loss(100.0, PROFILE, StressParameters())

        assert (borne, absorbed) == pytest.approx((83.75, 16.25))

    def test_a_bond_loses_only_once_while_the_rate_stays_high(self) -> None:
        conventional = Bank("X", "X", BankType.CONVENTIONAL, DataOrigin.SYNTHETIC, PROFILE, ())

        years = project(conventional, RATE_SHOCK, SENSITIVITY).years

        assert years[0].losses.market == pytest.approx(200 * 3 * 0.03)
        assert years[1].losses.market == 0
        assert years[2].losses.market == 0


class TestWithoutShock:
    @pytest.mark.parametrize("code", [bank.code for bank in load_catalogue().banks])
    def test_no_shock_keeps_every_indicator_at_its_starting_point(self, code: str) -> None:
        projection = project(bank(code), NO_SHOCK, SENSITIVITY)

        for result in projection.years:
            assert result.indicators == pytest.approx(projection.start)
            assert result.equity == pytest.approx(bank(code).profile.equity)


class TestShocks:
    @pytest.mark.parametrize("scenario", PREDEFINED_SCENARIOS, ids=lambda item: item.code)
    @pytest.mark.parametrize("code", ["CONVENTIONAL-SECTOR", "ISLAMIC-SECTOR"])
    def test_no_scenario_improves_solvency(self, scenario: Scenario, code: str) -> None:
        projection = project(bank(code), scenario, SENSITIVITY)

        start = projection.start[IndicatorCode.SOLVENCY_RATIO]
        assert all(
            item.indicators[IndicatorCode.SOLVENCY_RATIO] <= start for item in projection.years
        )

    @settings(max_examples=60, deadline=None)
    @given(
        weak=st.floats(min_value=0.0, max_value=2.0),
        extra=st.floats(min_value=0.0, max_value=2.0),
        index=st.integers(min_value=0, max_value=len(PREDEFINED_SCENARIOS) - 1),
        code=st.sampled_from(["CONVENTIONAL-SECTOR", "ISLAMIC-SECTOR", "ISLAMIC-C"]),
    )
    def test_a_stronger_shock_never_improves_solvency(
        self, weak: float, extra: float, index: int, code: str
    ) -> None:
        scenario = PREDEFINED_SCENARIOS[index]
        milder = project(bank(code), scenario.scaled(weak), SENSITIVITY)
        stronger = project(bank(code), scenario.scaled(weak + extra), SENSITIVITY)

        for gentle, hard in zip(milder.years, stronger.years, strict=True):
            assert (
                hard.indicators[IndicatorCode.SOLVENCY_RATIO]
                <= gentle.indicators[IndicatorCode.SOLVENCY_RATIO] + 1e-12
            )

    def test_a_weak_bank_suffers_more_than_a_strong_one(self) -> None:
        strong = project(bank("CONVENTIONAL-A"), SIMULTANEOUS_SHOCKS, SENSITIVITY)
        weak = project(bank("CONVENTIONAL-C"), SIMULTANEOUS_SHOCKS, SENSITIVITY)

        assert (
            weak.years[-1].indicators[IndicatorCode.SOLVENCY_RATIO]
            < strong.years[-1].indicators[IndicatorCode.SOLVENCY_RATIO]
        )


class TestTwoBusinessModels:
    def test_a_rate_rise_costs_an_islamic_bank_through_its_depositors_not_a_gap(self) -> None:
        islamic = project(bank("ISLAMIC-SECTOR"), RATE_SHOCK, SENSITIVITY)
        conventional = project(bank("CONVENTIONAL-SECTOR"), RATE_SHOCK, SENSITIVITY)

        assert islamic.years[0].losses.displaced_commercial_risk > 0
        assert conventional.years[0].losses.displaced_commercial_risk == 0

    def test_only_an_islamic_bank_shares_its_credit_losses(self) -> None:
        islamic = project(bank("ISLAMIC-SECTOR"), DEFAULT_WAVE, SENSITIVITY)
        conventional = project(bank("CONVENTIONAL-SECTOR"), DEFAULT_WAVE, SENSITIVITY)

        assert islamic.years[0].losses.absorbed_by_depositors > 0
        assert conventional.years[0].losses.absorbed_by_depositors == 0

    def test_a_rate_rise_drains_participatory_deposits_first(self) -> None:
        islamic = project(bank("ISLAMIC-SECTOR"), RATE_SHOCK, SENSITIVITY)
        conventional = project(bank("CONVENTIONAL-SECTOR"), RATE_SHOCK, SENSITIVITY)

        code = IndicatorCode.LIQUIDITY_RATIO
        assert islamic.years[0].indicators[code] < islamic.start[code]
        assert conventional.years[0].indicators[code] == pytest.approx(conventional.start[code])


class TestScenarios:
    def test_the_eight_predefined_scenarios_exist(self) -> None:
        assert len(PREDEFINED_SCENARIOS) == 8
        assert predefined("RECESSION") is RECESSION
        assert predefined("INCONNU") is None

    def test_combining_adds_the_shocks_year_by_year(self) -> None:
        both = combine([RECESSION, ASSET_QUALITY], "BOTH", "Les deux")

        assert both.value(ShockVariable.GDP_GROWTH, 0) == -4.0
        assert both.value(ShockVariable.DEFAULT_RATE, 1) == 1.0
        assert both.value(ShockVariable.COLLATERAL_VALUE, 2) == -20.0

    def test_the_simultaneous_scenario_carries_several_families_of_shocks(self) -> None:
        assert set(SIMULTANEOUS_SHOCKS.shocks) >= {
            ShockVariable.GDP_GROWTH,
            ShockVariable.POLICY_RATE,
            ShockVariable.EQUITY_MARKET,
        }


class TestNewShocksByHand:
    """F-ST-25 et F-ST-26 (ADR-095 D3) : la ruée et l'inflation, calculées à la main."""

    def conventional(self) -> Bank:
        return Bank(
            "TEST", "Banque d'essai", BankType.CONVENTIONAL, DataOrigin.SYNTHETIC, PROFILE, ()
        )

    def test_inflation_raises_operating_expenses_one_percent_per_point(self) -> None:
        # Charges de 25 ; +4 points d'inflation : 25 fois 4 % = 1,0 de charges en plus
        projection = project(self.conventional(), shock(ShockVariable.INFLATION, 4.0), SENSITIVITY)

        assert projection.years[0].losses.revenue == pytest.approx(1.0)
        assert projection.years[0].equity == pytest.approx(100.0 - 1.0)

    def test_lower_inflation_earns_nothing(self) -> None:
        projection = project(self.conventional(), shock(ShockVariable.INFLATION, -3.0), SENSITIVITY)

        assert projection.years[0].equity == pytest.approx(100.0)

    def test_a_run_is_paid_by_liquid_assets_then_by_a_fire_sale(self) -> None:
        # Dépôts 900 ; ruée de 20 % : 180 retirés. Actifs liquides 100 : il manque 80, vendus avec
        # une décote de 10 % : 8 de perte. Il ne reste aucun actif liquide.
        projection = project(
            self.conventional(), shock(ShockVariable.DEPOSIT_RUN, 20.0), SENSITIVITY
        )
        first = projection.years[0]

        assert first.losses.market == pytest.approx(8.0)
        assert first.equity == pytest.approx(92.0)
        assert first.indicators[IndicatorCode.LIQUIDITY_RATIO] == pytest.approx(0.0)

    def test_a_small_run_paid_by_liquid_assets_costs_no_capital(self) -> None:
        # Ruée de 10 % : 90 retirés, payés par les 100 d'actifs liquides ; il en reste 10 pour
        # 810 de dépôts
        projection = project(
            self.conventional(), shock(ShockVariable.DEPOSIT_RUN, 10.0), SENSITIVITY
        )
        first = projection.years[0]

        assert first.equity == pytest.approx(100.0)
        assert first.indicators[IndicatorCode.LIQUIDITY_RATIO] == pytest.approx(10.0 / 810.0)

    @pytest.mark.parametrize(
        "variable", [ShockVariable.EXCHANGE_RATE, ShockVariable.OIL_PRICE, ShockVariable.TOURISM]
    )
    def test_change_oil_and_tourism_act_only_through_their_links(
        self, variable: ShockVariable
    ) -> None:
        # Sans lien appliqué, ces trois variables ne touchent pas la banque (ADR-095 D3)
        projection = project(self.conventional(), shock(variable, 30.0), SENSITIVITY)

        assert projection.years[0].equity == pytest.approx(100.0)
