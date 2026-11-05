"""Modèles de tendance (ADR-028 D4, D6, D7) : formes fermées, reproductibilité, SHAP cohérent."""

import math
from dataclasses import replace

import numpy as np
import pytest
from statsmodels.tsa.arima.model import ARIMA

from app.domain.explanation_text import explanation_sentence
from app.domain.trend_features import (
    ALL_FEATURE_NAMES,
    FEATURE_NAMES,
    HORIZON_SESSIONS,
    TrendDataset,
    build_dataset,
)
from app.ml.trend_evaluation import compare_sentiment, evaluate
from app.ml.trend_explanations import explain, global_importance
from app.ml.trend_models import (
    XGBOOST_SENTIMENT,
    ArimaReturns,
    LstmTrend,
    NaiveDrift,
    TrendModel,
    XGBoostSentimentTrend,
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


@pytest.fixture(scope="module")
def dataset_with_news(dataset: TrendDataset) -> TrendDataset:
    """Le sentiment y annonce la cible, sur la seconde moitié : le modèle qui le lit doit gagner."""
    known = np.nan_to_num(dataset.targets)
    instrument = np.clip(known * 20, -1, 1)
    instrument[: len(known) // 2] = 0.0
    return replace(dataset, sentiments=np.column_stack([instrument, np.zeros(len(known))]))


def sentiment_models() -> list[TrendModel]:
    return [NaiveDrift(), XGBoostTrend(SEED), XGBoostSentimentTrend(SEED)]


def test_without_news_the_two_xgboost_are_the_same_model(dataset: TrendDataset) -> None:
    rows = training_rows(dataset)
    plain, with_sentiment = XGBoostTrend(SEED), XGBoostSentimentTrend(SEED)
    plain.fit(dataset, rows)
    with_sentiment.fit(dataset, rows)

    # Sinon, la comparaison montrerait un écart dû au hasard, pas au sentiment
    assert (plain.predict(dataset, rows) == with_sentiment.predict(dataset, rows)).all()


def test_the_model_that_reads_a_useful_sentiment_wins(dataset_with_news: TrendDataset) -> None:
    evaluation = evaluate(dataset_with_news, sentiment_models, min_train=120, step=30)

    assert evaluation.chosen().code == XGBOOST_SENTIMENT
    comparison = compare_sentiment(evaluation, dataset_with_news)
    assert comparison is not None
    assert comparison.error_with < comparison.error_without
    with_news = dataset_with_news.sentiments[evaluation.test_rows, 0] != 0
    assert comparison.sessions == int(with_news.sum())
    assert comparison.training_sessions >= 60
    assert comparison.is_conclusive


def test_sessions_tested_but_never_learned_are_not_conclusive(
    dataset_with_news: TrendDataset,
) -> None:
    # Le dernier réentraînement précède les titres : testés, mais jamais appris
    late = np.zeros_like(dataset_with_news.sentiments)
    late[-50:, 0] = 0.3
    data = replace(dataset_with_news, sentiments=late)
    evaluation = evaluate(data, sentiment_models, min_train=120, step=60)

    comparison = compare_sentiment(evaluation, data)
    assert comparison is not None
    assert comparison.sessions >= 30
    assert comparison.training_sessions < 60
    assert not comparison.is_conclusive


def test_a_few_sessions_are_not_conclusive(dataset_with_news: TrendDataset) -> None:
    few = np.zeros_like(dataset_with_news.sentiments)
    few[-20:-10, 0] = 0.3
    data = replace(dataset_with_news, sentiments=few)
    evaluation = evaluate(data, sentiment_models, min_train=120, step=30)

    comparison = compare_sentiment(evaluation, data)
    assert comparison is not None
    assert not comparison.is_conclusive


def test_no_session_with_news_gives_no_comparison(dataset: TrendDataset) -> None:
    evaluation = evaluate(dataset, sentiment_models, min_train=120, step=30)

    assert compare_sentiment(evaluation, dataset) is None


def test_the_sentiment_is_explained_like_the_other_variables(
    dataset_with_news: TrendDataset,
) -> None:
    rows = training_rows(dataset_with_news)
    model = XGBoostSentimentTrend(SEED)
    model.fit(dataset_with_news, rows)
    row = int(rows[-1])

    explanation = explain(model, dataset_with_news, row, rows, SEED)

    contributions = {item.feature: item.contribution for item in explanation.contributions}
    assert list(contributions) == list(ALL_FEATURE_NAMES)
    total = explanation.base_value + sum(contributions.values())
    assert total == pytest.approx(explanation.prediction, abs=1e-5)
    assert max(contributions, key=lambda name: abs(contributions[name])) == "sentiment_actif_7j"
    assert set(explanation.lime_weights) == set(ALL_FEATURE_NAMES)
    assert set(global_importance(model, dataset_with_news, rows, SEED)) == set(ALL_FEATURE_NAMES)
