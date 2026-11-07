"""Chaque hypothèse du stress test est listée avec sa valeur réelle et sa source (EXT-17)."""

from dataclasses import fields, replace

from app.domain.stress_assumptions import TEAM_VALUE_NOTE, stress_assumptions
from app.domain.stress_chain import StressParameters


def test_every_parameter_of_the_chain_is_listed() -> None:
    listed = {item.code.lower() for item in stress_assumptions()}
    assert len(listed) == len(fields(StressParameters))


def test_the_listed_value_follows_the_calculation() -> None:
    parameters = replace(StressParameters(), alpha=0.5, securities_duration=4.0)
    values = {item.code: item.value for item in stress_assumptions(parameters)}
    assert values["ALPHA"] == 0.5
    assert values["SECURITIES_DURATION"] == 4.0


def test_every_assumption_names_its_source() -> None:
    for item in stress_assumptions():
        assert item.label
        assert item.source


def test_the_note_says_once_that_the_values_are_a_team_choice() -> None:
    assert "choisie par l'équipe" in TEAM_VALUE_NOTE
    assert all("l'équipe" not in item.source for item in stress_assumptions())
