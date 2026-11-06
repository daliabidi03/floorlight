"""Les sensibilités estimées sur les banques américaines : signes et ordres de grandeur."""

import pytest

from app.ml.reference_satellite import (
    fit_sensitivity,
    read_macro,
    read_panel,
    reference_sensitivity,
    yearly_changes,
)


def test_unemployment_pushes_bad_loans_up_and_growth_pushes_them_down() -> None:
    sensitivity = reference_sensitivity()

    # Relevé du 06/11/2026 : +7,5 % de créances par point de chômage, -0,9 % par point de PIB
    assert sensitivity.unemployment == pytest.approx(0.075, abs=0.005)
    assert sensitivity.gdp_growth == pytest.approx(-0.009, abs=0.005)


def test_a_rate_rise_cannot_reduce_bad_loans() -> None:
    """Les taux baissent pendant les crises : sans contrainte, leur coefficient serait négatif."""
    assert reference_sensitivity().policy_rate == 0


def test_there_is_one_line_per_year_with_a_complete_history() -> None:
    table = yearly_changes(read_panel(), read_macro())

    assert len(table) == 24
    assert table.index.min() == 2002


def test_the_same_data_gives_the_same_sensitivity() -> None:
    panel, macro = read_panel(), read_macro()

    assert fit_sensitivity(panel, macro) == fit_sensitivity(panel, macro)
