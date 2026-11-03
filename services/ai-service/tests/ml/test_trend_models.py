"""Modèles de tendance (ADR-028 D4, D6, D7) : formes fermées, reproductibilité, SHAP cohérent."""

import math

import numpy as np
import pytest
from statsmodels.tsa.arima.model import ARIMA

from app.domain.explanation_text import explanation_sentence
from app.domain.trend_features import FEATURE_NAMES, HORIZON_SESSIONS, TrendDataset, build_dataset
from app.ml.trend_evaluation import evaluate
from app.ml.trend_explanations import explain, global_importance
from app.ml.trend_models import (
    ArimaReturns,
    LstmTrend,
    NaiveDrift,
    TrendModel,
    XGBoostTrend,
)

SEED = 7
SESSIONS = 420


@pytest.fixture(scope="module")
def dataset() -> TrendDataset:
    """Une marche aléatoire à dérive positive, avec des volumes, tirée avec une graine fixe."""
    generator = np.random.default_rng(SEED)
    returns = generator.normal(0.0004, 0.012, SESSIONS)
    closes = list(100 * np.exp(np.cumsum(returns)))
    volumes = list(generator.integers(800, 1_200, SESSIONS).astype(float))
    return build_dataset([f"j{index}" for index in range(SESSIONS)], closes, volumes)


def training_rows(data: TrendDataset) -> np.ndarray:
    return data.labelled_rows()[:-20]


def test_naive_reference_predicts_the_mean_trend(dataset: TrendDataset) -> None:
    model = NaiveDrift()
    rows = training_rows(dataset)
    model.fit(dataset, rows)
    assert math.isclose(model.drift, float(dataset.targets[rows].mean()))
    assert (model.predict(dataset, rows[:3]) == model.drift).all()


def test_arima_closed_form_matches_the_statsmodels_forecast(dataset: TrendDataset) -> None:
    rows = training_rows(dataset)
    model = ArimaReturns()
    model.fit(dataset, rows)
    last = int(rows.max())
    fitted = ARIMA(dataset.daily_returns[: last + 1], order=(1, 0, 0), trend="c").fit()
    forecast = float(fitted.forecast(HORIZON_SESSIONS).sum())
    assert math.isclose(model.predict(dataset, np.array([last]))[0], forecast, rel_tol=1e-6)


@pytest.mark.parametrize("factory", [lambda: XGBoostTrend(SEED), lambda: LstmTrend(SEED)])
def test_the_same_seed_gives_the_same_predictions(dataset: TrendDataset, factory: object) -> None:
    rows = training_rows(dataset)
    predictions = []
    for _ in range(2):
        model: TrendModel = factory()  # type: ignore[operator]
        model.fit(dataset, rows)
        predictions.append(model.predict(dataset, rows[-10:]))
    np.testing.assert_array_equal(predictions[0], predictions[1])


@pytest.mark.parametrize(
    "model",
    [NaiveDrift(), ArimaReturns(), XGBoostTrend(SEED), LstmTrend(SEED)],
    ids=["naif", "arima", "xgboost", "lstm"],
)
def test_contributions_add_up_to_the_prediction(dataset: TrendDataset, model: TrendModel) -> None:
    rows = training_rows(dataset)
    model.fit(dataset, rows)
    row = int(dataset.labelled_rows()[-1])
    explanation = explain(model, dataset, row, rows, SEED)

    assert [item.feature for item in explanation.contributions] == list(FEATURE_NAMES)
    total = explanation.base_value + sum(item.contribution for item in explanation.contributions)
    assert math.isclose(total, explanation.prediction, rel_tol=1e-4, abs_tol=1e-6)
    assert math.isclose(
        explanation.prediction, float(model.predict(dataset, np.array([row]))[0]), abs_tol=1e-9
    )
    if isinstance(model, XGBoostTrend):
        # LIME, en complément : un poids par variable
        assert set(explanation.lime_weights) == set(FEATURE_NAMES)


def test_global_importance_is_positive_and_named(dataset: TrendDataset) -> None:
    model = XGBoostTrend(SEED)
    rows = training_rows(dataset)
    model.fit(dataset, rows)
    importance = global_importance(model, dataset, rows, SEED)
    assert set(importance) == set(FEATURE_NAMES)
    assert all(value >= 0 for value in importance.values())


def test_walk_forward_scores_every_model_on_the_same_rows(dataset: TrendDataset) -> None:
    evaluation = evaluate(
        dataset, lambda: [NaiveDrift(), ArimaReturns(), XGBoostTrend(SEED)], min_train=150, step=40
    )

    counts = {model.scores.predictions for model in evaluation.models}
    assert len(counts) == 1
    assert evaluation.baseline().code == "NAIVE"
    for model in evaluation.models:
        assert 0 <= model.scores.interval_coverage <= 1
        assert model.scores.mean_absolute_error > 0
    learned = [model for model in evaluation.models if model.code != "NAIVE"]
    best_learned = min(learned, key=lambda model: model.scores.mean_absolute_error)
    assert evaluation.chosen() == best_learned


def test_the_sentence_names_the_two_strongest_pushes() -> None:
    assert explanation_sentence(
        {"rendement_5j": -0.004, "rsi_14": 0.002, "volatilite_20j": 0.0}
    ) == (
        "Le rendement des 5 dernières séances tire la prévision vers le bas ; "
        "le RSI sur 14 séances la tire vers le haut."
    )
    assert explanation_sentence({"rendement_5j": 0.0}).startswith("Aucune variable")
