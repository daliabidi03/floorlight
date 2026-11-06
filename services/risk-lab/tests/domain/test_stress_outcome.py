"""Zones, besoin en capital et score de résilience (ST-MDL-04, ST-MDL-05)."""

import pytest

from app.domain.bank_panel import Bank, IndicatorCode
from app.domain.stress_chain import CreditSensitivity, project
from app.domain.stress_outcome import (
    DEFAULT_THRESHOLDS,
    Threshold,
    Zone,
    capital_need,
    outcome_of,
    resilience_score,
    zone_of,
)
from app.domain.stress_scenarios import NO_SHOCK, SIMULTANEOUS_SHOCKS
from app.services.bank_catalogue import load_catalogue

SENSITIVITY = CreditSensitivity(gdp_growth=-0.009, unemployment=0.075, policy_rate=0.0)


def bank(code: str) -> Bank:
    found = load_catalogue().find(code)
    assert found is not None
    return found


@pytest.mark.parametrize(
    ("value", "zone"), [(0.13, Zone.GREEN), (0.11, Zone.ORANGE), (0.09, Zone.RED)]
)
def test_solvency_is_dangerous_when_low(value: float, zone: Zone) -> None:
    assert zone_of(value, DEFAULT_THRESHOLDS[IndicatorCode.SOLVENCY_RATIO]) == zone


@pytest.mark.parametrize(
    ("value", "zone"), [(0.10, Zone.GREEN), (0.17, Zone.ORANGE), (0.25, Zone.RED)]
)
def test_bad_loans_are_dangerous_when_high(value: float, zone: Zone) -> None:
    assert zone_of(value, DEFAULT_THRESHOLDS[IndicatorCode.NPL_RATIO]) == zone


def test_a_value_on_the_threshold_stays_in_the_safer_zone() -> None:
    assert zone_of(0.12, Threshold(0.12, 0.10, is_low_bad=True)) == Zone.GREEN


def test_the_capital_need_brings_the_ratio_back_to_the_minimum() -> None:
    # 10 % de 1 000 = 100 ; il reste 70
    assert capital_need(70.0, 1_000.0, 0.10) == pytest.approx(30.0)
    assert capital_need(120.0, 1_000.0, 0.10) == 0


def test_the_score_goes_from_one_hundred_to_zero_at_the_minimum() -> None:
    assert resilience_score(0.14, 0.14, 0.10) == pytest.approx(100.0)
    assert resilience_score(0.14, 0.12, 0.10) == pytest.approx(50.0)
    assert resilience_score(0.14, 0.09, 0.10) == 0
    assert resilience_score(0.09, 0.08, 0.10) == 0


def test_without_shock_the_bank_keeps_its_score_and_needs_no_capital() -> None:
    outcome = outcome_of(project(bank("CONVENTIONAL-SECTOR"), NO_SHOCK, SENSITIVITY))

    assert outcome.resilience_score == pytest.approx(100.0)
    assert outcome.capital_need == 0
    assert outcome.years_before_breach is None
    assert outcome.equity_impact == pytest.approx(0.0)


def test_a_severe_scenario_tells_when_the_minimum_is_crossed() -> None:
    outcome = outcome_of(project(bank("CONVENTIONAL-C"), SIMULTANEOUS_SHOCKS, SENSITIVITY))

    assert outcome.years_before_breach == 1
    assert outcome.capital_need > 0
    assert outcome.worst_zone == Zone.RED
    assert outcome.credit_losses > 0
    assert outcome.market_losses > 0
