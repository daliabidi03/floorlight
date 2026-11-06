"""Les modèles de tarification : aucune fuite, parts exactes, calcul reproductible (ACT-01)."""

import numpy as np
import pandas as pd
import pytest

from app.ml.pricing_models import (
    VARIABLES,
    Algorithm,
    background_of,
    explain_contract,
    fit_pricing,
    lime_check,
    measure,
    reference_measures,
    split_policies,
)
from app.services.insurance_data import load_policies

SEED = 7
ROWS = 12_000
ALL_VARIABLES = tuple(VARIABLES)


@pytest.fixture(scope="module")
def parts() -> tuple[pd.DataFrame, pd.DataFrame]:
    return split_policies(load_policies().head(ROWS), SEED)


def test_a_contract_is_never_in_both_parts(parts: tuple[pd.DataFrame, pd.DataFrame]) -> None:
    train, test = parts

    assert set(train.index).isdisjoint(test.index)
    assert len(train) + len(test) == ROWS
    assert len(test) == ROWS // 5


@pytest.mark.parametrize("algorithm", list(Algorithm))
def test_the_shares_add_up_to_the_gap_with_the_average_contract(
    parts: tuple[pd.DataFrame, pd.DataFrame], algorithm: Algorithm
) -> None:
    train, test = parts
    model = fit_pricing(train, algorithm, ALL_VARIABLES, SEED)
    background = background_of(train, SEED)
    contract = test.iloc[[3]]

    shares = explain_contract(model, contract, background)

    gap = model.predict_premium(contract)[0] - model.predict_premium(background).mean()
    assert set(shares) == set(ALL_VARIABLES)
    assert sum(shares.values()) == pytest.approx(gap, rel=1e-6)


def test_the_premium_is_the_frequency_times_the_mean_cost(
    parts: tuple[pd.DataFrame, pd.DataFrame],
) -> None:
    train, test = parts
    model = fit_pricing(train, Algorithm.GLM, ALL_VARIABLES, SEED)
    contracts = test.head(5)

    frequency = model.predict_frequency(contracts)
    cost = model.predict_cost(contracts)

    assert frequency is not None
    assert cost is not None
    assert model.predict_premium(contracts) == pytest.approx(frequency * cost)


def test_a_tweedie_model_gives_a_premium_without_frequency(
    parts: tuple[pd.DataFrame, pd.DataFrame],
) -> None:
    train, test = parts
    model = fit_pricing(train, Algorithm.TWEEDIE, ALL_VARIABLES, SEED)

    measures = measure(model, test)

    assert model.predict_frequency(test.head(1)) is None
    assert measures.frequency_deviance is None
    assert measures.cost_deviance is None


def test_the_same_choices_give_the_same_model(parts: tuple[pd.DataFrame, pd.DataFrame]) -> None:
    train, test = parts
    first = fit_pricing(train, Algorithm.GRADIENT_BOOSTING, ALL_VARIABLES, SEED)
    second = fit_pricing(train, Algorithm.GRADIENT_BOOSTING, ALL_VARIABLES, SEED)

    assert np.array_equal(first.predict_premium(test), second.predict_premium(test))


def test_only_the_chosen_variables_count(parts: tuple[pd.DataFrame, pd.DataFrame]) -> None:
    train, test = parts
    model = fit_pricing(train, Algorithm.GLM, ("bonus_malus",), SEED)
    changed = test.head(1).assign(region="R11", driver_age=30)
    same = changed.assign(region="R93", driver_age=60)

    assert model.predict_premium(changed) == pytest.approx(model.predict_premium(same))


def test_the_reference_ranks_nothing(parts: tuple[pd.DataFrame, pd.DataFrame]) -> None:
    train, test = parts

    reference = reference_measures(train, test)

    assert reference.gini == 0.0
    assert reference.lorenz.claim_shares == reference.lorenz.exposure_shares


def test_a_model_is_judged_against_the_reference_on_the_same_contracts(
    parts: tuple[pd.DataFrame, pd.DataFrame],
) -> None:
    train, test = parts
    model = fit_pricing(train, Algorithm.GLM, ALL_VARIABLES, SEED)

    measures = measure(model, test)

    assert measures.gini > 0
    assert 0.5 < measures.predicted_to_observed < 1.5


def test_lime_checks_every_variable(parts: tuple[pd.DataFrame, pd.DataFrame]) -> None:
    train, test = parts
    model = fit_pricing(train, Algorithm.GLM, ALL_VARIABLES, SEED)

    weights = lime_check(model, test.iloc[[0]], background_of(train, SEED), SEED)

    assert set(weights) == set(ALL_VARIABLES)
