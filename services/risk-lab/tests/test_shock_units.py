"""Chaque choc porte son unité (EXT-169) : « -40 % » de tourisme, jamais « -40 points »."""

from app.domain.stress_scenarios import TOURISM_CREDIT
from app.schemas.stress_tests import ShockResponse, to_scenario_response


def test_a_listed_scenario_gives_the_unit_of_each_shock() -> None:
    response = to_scenario_response("PREDEFINED", TOURISM_CREDIT)

    units = {shock.variable: shock.unit for shock in response.shocks}
    assert units == {"TOURISM": "%", "DEFAULT_RATE": "points"}


def test_a_result_stored_before_the_units_reads_the_unit_of_its_variable() -> None:
    stored = {"variable": "TOURISM", "label": "Recettes du tourisme", "values": [-40.0]}

    assert ShockResponse.model_validate(stored).unit == "%"
