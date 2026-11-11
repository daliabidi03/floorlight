"""Les vraies années d'un stress test (EXT-70) : 2025, 2026, 2027, jamais « année 1 »."""

from typing import Any

from app.domain.bank_panel import BASE_YEAR, projection_years
from app.domain.stress_scenarios import RATE_SHOCK
from app.schemas.stress_tests import shock_bounds, to_run_response, to_scenario_response


def stored_run(**overrides: Any) -> dict[str, Any]:
    """Un résultat tel qu'il est gardé en base, en noms de colonnes."""
    run: dict[str, Any] = {
        "id": "8f0b6c1e-5d1a-4f5e-9a51-0c9a4c2f6f10",
        "scenario_code": "RATE_SHOCK",
        "scenario_name": "Hausse des taux",
        "scenario_description": "Les taux montent de 3 points.",
        "computed_at": "2026-11-11T09:00:00+00:00",
        "horizon": 3,
        "shocks": [],
        "banks": [
            {
                "bank_code": "ISLAMIC-SECTOR",
                "bank_name": "Banques islamiques",
                "bank_type": "ISLAMIC",
                "origin": "REPORTED",
                "indicators": [],
                "credit_losses": 10.0,
                "market_losses": 0.0,
                "revenue_losses": 0.0,
                "absorbed_by_depositors": 0.0,
                "equity_impact": -10.0,
                "capital_need": 5.0,
                "resilience_score": 20.0,
                "years_before_breach": 2,
                "worst_zone": "RED",
            }
        ],
        "gdp_sensitivity": 0.1,
        "unemployment_sensitivity": 0.2,
        "rate_sensitivity": 0.3,
    }
    run.update(overrides)
    return run


def test_the_years_follow_the_starting_balance_sheets() -> None:
    assert BASE_YEAR == 2024
    assert projection_years(3) == [2025, 2026, 2027]
    assert projection_years(2, base_year=2030) == [2031, 2032]


def test_a_scenario_and_its_bounds_say_their_years() -> None:
    assert to_scenario_response("PREDEFINED", RATE_SHOCK).years == [2025, 2026, 2027]
    assert all(bounds.years == [2025, 2026, 2027] for bounds in shock_bounds())


def test_a_run_says_its_years_and_the_year_a_bank_breaks() -> None:
    response = to_run_response(stored_run(base_year=2024))

    assert response.base_year == 2024
    assert response.years == [2025, 2026, 2027]
    # Rang 2 : la deuxième année du scénario, 2026
    assert response.banks[0].breach_year == 2026
    assert response.model_dump(by_alias=True)["years"] == [2025, 2026, 2027]


def test_a_run_saved_before_the_change_starts_from_2024() -> None:
    response = to_run_response(stored_run())

    assert response.base_year == 2024
    assert response.banks[0].breach_year == 2026


def test_a_bank_that_holds_has_no_breach_year() -> None:
    run = stored_run()
    run["banks"][0]["years_before_breach"] = None

    assert to_run_response(run).banks[0].breach_year is None
