"""Monte Carlo et stress test inversé (ST-SCN-02)."""

import pytest

from app.domain.bank_panel import Bank, IndicatorCode
from app.domain.stress_chain import project
from app.domain.stress_scenarios import Scenario
from app.ml.reference_satellite import macro_history, reference_sensitivity
from app.ml.scenario_generation import (
    DRAWS,
    ThresholdOutOfReachError,
    monte_carlo,
    reverse_stress_test,
)
from app.services.bank_catalogue import load_catalogue

SEED = 20261106


def bank(code: str) -> Bank:
    found = load_catalogue().find(code)
    assert found is not None
    return found


def lowest(code: str, scenario: Scenario) -> float:
    years = project(bank(code), scenario, reference_sensitivity()).years
    return min(item.indicators[IndicatorCode.SOLVENCY_RATIO] for item in years)


class TestMonteCarlo:
    def test_the_tail_is_worse_than_the_median(self) -> None:
        result = monte_carlo(bank("ISLAMIC-SECTOR"), macro_history(), reference_sensitivity(), SEED)

        assert result.retained_solvency < result.median_solvency
        assert DRAWS == 2000

    def test_the_retained_scenario_gives_the_announced_solvency(self) -> None:
        result = monte_carlo(bank("ISLAMIC-SECTOR"), macro_history(), reference_sensitivity(), SEED)

        assert lowest("ISLAMIC-SECTOR", result.scenario) == pytest.approx(result.retained_solvency)

    def test_the_same_seed_gives_the_same_scenario(self) -> None:
        arguments = (bank("ISLAMIC-SECTOR"), macro_history(), reference_sensitivity(), SEED)

        assert monte_carlo(*arguments) == monte_carlo(*arguments)


class TestReverse:
    def test_it_finds_the_shock_that_reaches_the_threshold(self) -> None:
        result = reverse_stress_test(
            bank("CONVENTIONAL-SECTOR"), 0.10, macro_history(), reference_sensitivity()
        )

        assert lowest("CONVENTIONAL-SECTOR", result.scenario) == pytest.approx(0.10, abs=1e-3)

    def test_a_scenario_found_is_adverse(self) -> None:
        result = reverse_stress_test(
            bank("CONVENTIONAL-SECTOR"), 0.10, macro_history(), reference_sensitivity()
        )

        assert result.retained_solvency < result.median_solvency

    def test_a_bank_already_under_the_threshold_is_refused(self) -> None:
        with pytest.raises(ThresholdOutOfReachError, match="déjà sous ce seuil"):
            reverse_stress_test(
                bank("CONVENTIONAL-C"), 0.20, macro_history(), reference_sensitivity()
            )
