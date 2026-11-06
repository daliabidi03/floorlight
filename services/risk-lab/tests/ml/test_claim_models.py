"""La survenance d'un sinistre : mesures, exposition, explication (ACT-03)."""

import numpy as np
import pandas as pd
import pytest

from app.ml.claim_models import (
    ClaimAlgorithm,
    fit_claim_model,
    measure_claims,
    reference_claims,
)
from app.ml.pricing_models import VARIABLES, background_of, shapley_of_row, split_policies
from app.services.claim_service import probability_sentence
from app.services.insurance_data import load_policies

SEED = 7
ROWS = 15_000
ALL_VARIABLES = tuple(VARIABLES)


@pytest.fixture(scope="module")
def parts() -> tuple[pd.DataFrame, pd.DataFrame]:
    return split_policies(load_policies().head(ROWS), SEED)


@pytest.mark.parametrize("algorithm", list(ClaimAlgorithm))
def test_a_model_beats_the_reference_on_the_ranking(
    parts: tuple[pd.DataFrame, pd.DataFrame], algorithm: ClaimAlgorithm
) -> None:
    train, test = parts
    model = fit_claim_model(train, algorithm, ALL_VARIABLES, SEED)

    measures = measure_claims(model, test)

    assert measures.auc > reference_claims(train, test).auc
    assert 0 <= measures.brier < 1
    assert len(measures.calibration.predicted) == 10


def test_a_longer_exposure_means_a_higher_probability(
    parts: tuple[pd.DataFrame, pd.DataFrame],
) -> None:
    train, test = parts
    model = fit_claim_model(train, ClaimAlgorithm.LOGISTIC, ALL_VARIABLES, SEED)
    contract = test.head(1)

    short = model.predict_probability(contract.assign(exposure=0.1))
    annual = model.predict_annual(contract.assign(exposure=0.1))

    assert annual[0] > short[0]


def test_the_shares_add_up_to_the_gap_with_the_average_contract(
    parts: tuple[pd.DataFrame, pd.DataFrame],
) -> None:
    train, test = parts
    model = fit_claim_model(train, ClaimAlgorithm.LOGISTIC, ALL_VARIABLES, SEED)
    background = background_of(train, SEED)
    contract = test.iloc[[2]]

    shares = shapley_of_row(model.predict_annual, ALL_VARIABLES, contract, background)

    gap = model.predict_annual(contract)[0] - model.predict_annual(background).mean()
    assert sum(shares.values()) == pytest.approx(gap, rel=1e-6)


def test_the_same_choices_give_the_same_model(parts: tuple[pd.DataFrame, pd.DataFrame]) -> None:
    train, test = parts
    first = fit_claim_model(train, ClaimAlgorithm.GRADIENT_BOOSTING, ALL_VARIABLES, SEED)
    second = fit_claim_model(train, ClaimAlgorithm.GRADIENT_BOOSTING, ALL_VARIABLES, SEED)

    assert np.array_equal(first.predict_annual(test), second.predict_annual(test))


def test_the_sentence_goes_with_the_sign_of_the_gap() -> None:
    assert probability_sentence(0.10, 0.07, [("Bonus-malus", 0.02)]) == (
        "Ce contrat est 3,0 points au-dessus de la moyenne : "
        "le facteur principal est bonus-malus (+2,0 points)."
    )
    assert probability_sentence(0.05, 0.07, [("Zone", -0.02)]).startswith(
        "Ce contrat est 2,0 points en dessous"
    )
