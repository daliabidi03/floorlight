"""Paramètres réglables des modèles de prix : ceux du modèle, et lui seul, dans leurs bornes."""

import pytest

from app.domain.model_parameters import (
    CURVE_PARAMETERS,
    INSTRUMENT_PARAMETERS,
    PARAMETER_LIMITS,
    ParameterName,
    SimulationModel,
    check_parameters,
)

MERTON = INSTRUMENT_PARAMETERS[SimulationModel.MERTON]
COCA_COLA = {
    ParameterName.DRIFT: 0.06,
    ParameterName.VOLATILITY: 0.19,
    ParameterName.JUMP_INTENSITY: 0.5,
    ParameterName.JUMP_MEAN: -0.04,
    ParameterName.JUMP_VOLATILITY: 0.06,
}


def test_the_parameters_of_the_model_within_their_limits_are_accepted() -> None:
    assert check_parameters(MERTON, COCA_COLA) is None


def test_the_limits_themselves_are_allowed() -> None:
    crash = {**COCA_COLA, ParameterName.VOLATILITY: 2.0, ParameterName.DRIFT: -0.5}

    assert check_parameters(MERTON, crash) is None


@pytest.mark.parametrize(
    ("name", "value"),
    [
        (ParameterName.VOLATILITY, 0.0),  # un prix immobile n'est plus un marché
        (ParameterName.VOLATILITY, 2.5),
        (ParameterName.DRIFT, 0.6),
        (ParameterName.JUMP_INTENSITY, -1.0),
    ],
)
def test_a_value_outside_its_limits_is_refused_and_named(name: ParameterName, value: float) -> None:
    problem = check_parameters(MERTON, {**COCA_COLA, name: value})

    assert problem is not None
    assert problem.code == "PARAMETER_OUT_OF_RANGE"
    assert problem.detail.startswith(name.value)


def test_jumps_cannot_be_added_to_a_model_without_jumps() -> None:
    problem = check_parameters(INSTRUMENT_PARAMETERS[SimulationModel.GBM], COCA_COLA)

    assert problem is not None
    assert problem.code == "PARAMETERS_DO_NOT_FIT_MODEL"
    assert problem.detail == "Ce modèle se règle avec exactement : drift, volatility."


def test_a_missing_parameter_is_refused() -> None:
    incomplete = {ParameterName.DRIFT: 0.06}

    problem = check_parameters(MERTON, incomplete)

    assert problem is not None
    assert problem.code == "PARAMETERS_DO_NOT_FIT_MODEL"


def test_a_bond_follows_its_curve_and_has_nothing_to_adjust() -> None:
    problem = check_parameters(INSTRUMENT_PARAMETERS[SimulationModel.YIELD_CURVE], {})

    assert problem is not None
    assert problem.code == "NO_ADJUSTABLE_PARAMETER"


def test_every_adjustable_parameter_has_limits() -> None:
    names = {name for names in INSTRUMENT_PARAMETERS.values() for name in names}

    assert names | set(CURVE_PARAMETERS) <= set(PARAMETER_LIMITS)
