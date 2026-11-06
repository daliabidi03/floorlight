"""Rejouer une crise réelle : 2008, le COVID-19, la hausse des taux de 2022."""

import pytest

from app.domain.historical_scenarios import EPISODES, historical_scenario
from app.domain.stress_scenarios import Scenario, ShockVariable
from app.ml.reference_satellite import macro_years

MACRO = macro_years()


def scenario(code: str) -> Scenario:
    return historical_scenario(next(item for item in EPISODES if item.code == code), MACRO)


def test_2008_takes_the_real_market_fall() -> None:
    crisis = scenario("CRISIS_2008")

    # S&P : -38,5 % en 2008, puis +23,5 % : 0,615 x 1,235 = 0,7595
    assert crisis.value(ShockVariable.EQUITY_MARKET, 0) == pytest.approx(-38.5, abs=0.1)
    assert crisis.value(ShockVariable.EQUITY_MARKET, 1) == pytest.approx(-24.1, abs=0.1)


def test_2008_measures_unemployment_against_the_year_before() -> None:
    crisis = scenario("CRISIS_2008")

    # 9,254 en 2009 contre 4,622 en 2007
    assert crisis.value(ShockVariable.UNEMPLOYMENT, 1) == pytest.approx(4.63, abs=0.01)


def test_2022_is_above_all_a_rate_shock() -> None:
    rates = scenario("RATES_2022")

    assert rates.value(ShockVariable.POLICY_RATE, 1) > 5
    assert abs(rates.value(ShockVariable.UNEMPLOYMENT, 1)) < 3


def test_covid_is_a_shock_on_growth() -> None:
    covid = scenario("COVID_2020")

    assert covid.value(ShockVariable.GDP_GROWTH, 0) < -4
