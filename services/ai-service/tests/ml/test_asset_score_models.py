"""Modèle commun du score des actifs (F-AI-09, F-AI-10) : référence, fuite, explication."""

import math

import numpy as np
import pytest

from app.domain.asset_scores import AssetPanel, asset_rows, merged_panel
from app.domain.trend_features import FEATURE_NAMES
from app.ml.asset_score_models import (
    MIN_TRAIN_DAYS,
    PERCENTILES,
    TooFewSessionsError,
    evaluate_panel,
    explain_row,
    fit_bundle,
    global_importance,
    percentile_score,
)

SEED = 7
SESSIONS = 900


def days(count: int) -> list[str]:
    return [f"jour-{index:04d}" for index in range(count)]


def series(seed: int, daily_volatility: float, sessions: int = SESSIONS) -> list[float]:
    generator = np.random.default_rng(seed)
    return list(100 * np.exp(np.cumsum(generator.normal(0.0002, daily_volatility, sessions))))


def panel(sessions: int = SESSIONS) -> AssetPanel:
    return merged_panel(
        [
            asset_rows(
                f"A{index}", days(sessions), series(index, volatility, sessions), [1.0] * sessions
            )
            for index, volatility in enumerate((0.006, 0.012, 0.024))
        ]
    )


def test_the_risk_model_is_measured_against_its_baseline() -> None:
    evaluation = evaluate_panel(panel(), SEED)

    assert evaluation.predictions > 0
    assert evaluation.first_test_day < evaluation.last_test_day
    assert evaluation.risk.baseline_error > 0
    # Trois volatilités bien distinctes et stables : le modèle les apprend mieux que le hasard
    assert evaluation.risk.mean_absolute_error < 0.08
    assert 0 <= evaluation.direction_accuracy <= 1


def test_the_first_judged_day_comes_after_two_years_and_the_purge() -> None:
    evaluation = evaluate_panel(panel(), SEED)

    assert evaluation.first_test_day > days(SESSIONS)[50 + MIN_TRAIN_DAYS]


def test_changing_the_future_changes_no_earlier_prediction() -> None:
    first = panel()
    changed = AssetPanel(
        symbols=first.symbols,
        days=first.days,
        features=first.features,
        future_returns=first.future_returns.copy(),
        future_volatilities=first.future_volatilities.copy(),
    )
    # Les cibles des dernières lignes changent : seuls les derniers blocs peuvent le voir
    last_day = sorted(set(first.days))[-120]
    late = np.array([day >= last_day for day in first.days])
    changed.future_returns[late] += 0.5
    changed.future_volatilities[late] += 0.5

    before = evaluate_panel(first, SEED)
    after = evaluate_panel(changed, SEED)

    keep = before.predictions // 2
    assert np.array_equal(before.risk_predictions[:keep], after.risk_predictions[:keep])
    assert np.array_equal(before.return_predictions[:keep], after.return_predictions[:keep])


def test_the_same_seed_gives_the_same_measures() -> None:
    assert evaluate_panel(panel(), SEED).risk == evaluate_panel(panel(), SEED).risk


def test_too_few_sessions_are_refused() -> None:
    with pytest.raises(TooFewSessionsError):
        evaluate_panel(panel(300), SEED)


def test_a_score_reads_the_percentile_of_the_panel() -> None:
    levels = np.percentile(np.arange(0.0, 1001.0), PERCENTILES)

    assert percentile_score(-5, levels) == 0
    assert percentile_score(500, levels) == 50
    assert percentile_score(5_000, levels) == 100


def test_contributions_add_up_to_the_prediction() -> None:
    data = panel()
    evaluation = evaluate_panel(data, SEED)
    bundle = fit_bundle(data, evaluation, SEED)
    features = data.features[-1]

    explanation = explain_row(bundle.risk_model, features)

    total = explanation.base_value + sum(item.contribution for item in explanation.contributions)
    assert total == pytest.approx(
        float(bundle.risk_model.predict(features.reshape(1, -1))[0]), abs=1e-4
    )
    assert bundle.return_interval[0] < 0 < bundle.return_interval[1]


def test_lime_checks_each_variable_when_the_version_kept_its_sample() -> None:
    data = panel()
    bundle = fit_bundle(data, evaluate_panel(data, SEED), SEED)
    features = data.features[-1]

    explanation = explain_row(bundle.risk_model, features, bundle.training_sample, SEED)

    assert set(explanation.lime_weights) == set(FEATURE_NAMES)


def test_an_older_version_without_sample_stays_explained_by_shap() -> None:
    data = panel()
    bundle = fit_bundle(data, evaluate_panel(data, SEED), SEED)

    explanation = explain_row(bundle.risk_model, data.features[-1], None, SEED)

    assert explanation.lime_weights == {}
    assert len(explanation.contributions) == len(FEATURE_NAMES)


def test_global_importance_points_at_volatility_for_the_risk_model() -> None:
    data = panel()
    bundle = fit_bundle(data, evaluate_panel(data, SEED), SEED)

    importance = global_importance(bundle.risk_model, data, SEED)

    assert max(importance, key=lambda name: importance[name]) == "volatilite_20j"
    assert math.isfinite(sum(importance.values()))
