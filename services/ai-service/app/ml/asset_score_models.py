"""Le modèle commun du score des actifs (IA-PRD-04, ADR-028 D9, F-AI-09, F-AI-10).

Deux XGBoost sur le panier : la volatilité et le rendement des 20 prochaines séances. La validation
avance dans le temps pour tout le panier à la fois : un trimestre n'est jugé que par un modèle qui
n'a vu aucune cible encore inconnue à son début. Chacun est comparé à sa référence naïve.
"""

from collections.abc import Callable
from dataclasses import dataclass

import numpy as np
import numpy.typing as npt
import shap
from lime.lime_tabular import LimeTabularExplainer
from xgboost import XGBRegressor

from app.domain.asset_scores import AssetPanel
from app.domain.forecast_metrics import INTERVAL_LEVEL, residual_interval
from app.domain.trend_features import FEATURE_NAMES
from app.domain.walk_forward import walk_forward_blocks
from app.ml.trend_explanations import LIME_SAMPLES, FeatureContribution, LocalExplanation

FloatArray = npt.NDArray[np.float64]
IntArray = npt.NDArray[np.int64]

# Deux ans de séances communes avant le premier jugement ; réentraînement chaque trimestre
MIN_TRAIN_DAYS = 504
REFIT_DAYS = 63
# 20 séances d'un instrument peuvent couvrir plus de jours du calendrier commun (jours fériés
# propres à sa place) : 30 jours communs garantissent que la cible est connue
PURGE_DAYS = 30
PERCENTILES = np.linspace(0, 100, 101)
IMPORTANCE_ROWS = 300
TRAINING_SAMPLE_ROWS = 1000
MIN_TESTED_ROWS = 100


@dataclass(frozen=True)
class TargetScores:
    """Erreur absolue moyenne hors échantillon, face à celle de la référence naïve."""

    mean_absolute_error: float
    baseline_error: float


@dataclass(frozen=True)
class AssetScoreEvaluation:
    risk: TargetScores
    performance: TargetScores
    direction_accuracy: float
    predictions: int
    first_test_day: str
    last_test_day: str
    risk_predictions: FloatArray
    return_predictions: FloatArray
    risk_residuals: FloatArray
    return_residuals: FloatArray


@dataclass(frozen=True)
class AssetScoreBundle:
    """Les deux modèles ajustés sur tout le panier, et de quoi lire leurs sorties."""

    risk_model: XGBRegressor
    return_model: XGBRegressor
    # Centiles des prédictions hors échantillon : la note d'un actif s'y lit de 0 à 100
    risk_levels: FloatArray
    return_levels: FloatArray
    # Écarts tirés des erreurs hors échantillon : (bas, haut)
    return_interval: tuple[float, float]
    interval_level: float
    seed: int
    # Un échantillon des variables d'entraînement, pour les plages de LIME
    training_sample: FloatArray | None = None


class TooFewSessionsError(ValueError):
    """Le panier ne couvre pas assez de séances communes pour une validation qui avance."""


def _model(seed: int) -> XGBRegressor:
    return XGBRegressor(
        n_estimators=150,
        max_depth=3,
        learning_rate=0.05,
        subsample=0.8,
        colsample_bytree=0.8,
        tree_method="hist",
        random_state=seed,
        n_jobs=1,
    )


def _day_indices(panel: AssetPanel) -> tuple[IntArray, list[str]]:
    calendar = sorted(set(panel.days))
    position = {day: index for index, day in enumerate(calendar)}
    indices = np.fromiter((position[day] for day in panel.days), dtype=np.int64)
    return indices, calendar


BlockCallback = Callable[[int, int], None]


def evaluate_panel(
    panel: AssetPanel, seed: int, on_block: BlockCallback | None = None
) -> AssetScoreEvaluation:
    """Chaque trimestre est prédit par des modèles entraînés sur les cibles déjà connues."""
    indices, calendar = _day_indices(panel)
    labelled = np.zeros(len(panel.days), dtype=bool)
    labelled[panel.labelled_rows()] = True
    blocks = walk_forward_blocks(len(calendar), MIN_TRAIN_DAYS, REFIT_DAYS, PURGE_DAYS)
    tested: list[IntArray] = []
    risks: list[FloatArray] = []
    returns: list[FloatArray] = []
    for number, block in enumerate(blocks):
        if on_block is not None:
            on_block(number, len(blocks))
        train = np.flatnonzero(labelled & (indices < block.train_end))
        test = np.flatnonzero(labelled & (indices >= block.test_start) & (indices < block.test_end))
        if train.size == 0 or test.size == 0:
            continue
        features = panel.features[train]
        risk_model = _model(seed).fit(features, panel.future_volatilities[train])
        return_model = _model(seed).fit(features, panel.future_returns[train])
        tested.append(test)
        risks.append(np.asarray(risk_model.predict(panel.features[test]), dtype=np.float64))
        returns.append(np.asarray(return_model.predict(panel.features[test]), dtype=np.float64))
    rows = np.concatenate(tested) if tested else np.array([], dtype=np.int64)
    if rows.size < MIN_TESTED_ROWS:
        raise TooFewSessionsError
    risk_predictions = np.concatenate(risks)
    return_predictions = np.concatenate(returns)
    real_risk = panel.future_volatilities[rows]
    real_return = panel.future_returns[rows]
    days = sorted(panel.days[int(row)] for row in rows)
    return AssetScoreEvaluation(
        risk=TargetScores(
            float(np.abs(real_risk - risk_predictions).mean()),
            float(np.abs(real_risk - panel.current_volatilities()[rows]).mean()),
        ),
        performance=TargetScores(
            float(np.abs(real_return - return_predictions).mean()),
            float(np.abs(real_return).mean()),
        ),
        direction_accuracy=float((np.sign(real_return) == np.sign(return_predictions)).mean()),
        predictions=int(rows.size),
        first_test_day=days[0],
        last_test_day=days[-1],
        risk_predictions=risk_predictions,
        return_predictions=return_predictions,
        risk_residuals=real_risk - risk_predictions,
        return_residuals=real_return - return_predictions,
    )


def fit_bundle(panel: AssetPanel, evaluation: AssetScoreEvaluation, seed: int) -> AssetScoreBundle:
    rows = panel.labelled_rows()
    interval = residual_interval(
        evaluation.return_residuals, np.zeros_like(evaluation.return_residuals)
    )
    return AssetScoreBundle(
        risk_model=_model(seed).fit(panel.features[rows], panel.future_volatilities[rows]),
        return_model=_model(seed).fit(panel.features[rows], panel.future_returns[rows]),
        risk_levels=np.percentile(evaluation.risk_predictions, PERCENTILES),
        return_levels=np.percentile(evaluation.return_predictions, PERCENTILES),
        return_interval=(interval.lower, interval.upper),
        interval_level=INTERVAL_LEVEL,
        seed=seed,
        training_sample=panel.features[rows][-TRAINING_SAMPLE_ROWS:],
    )


def percentile_score(value: float, levels: FloatArray) -> int:
    """La note de 0 à 100 : la part des prédictions du panier qui sont sous cette valeur."""
    return int(np.clip(np.searchsorted(levels, value, side="right") - 1, 0, 100))


def lime_weights_of(
    model: XGBRegressor, features: FloatArray, training_sample: FloatArray | None, seed: int
) -> dict[str, float]:
    """Le contrôle LIME ; vide pour une version entraînée avant son ajout."""
    if training_sample is None:
        return {}
    lime = LimeTabularExplainer(
        training_sample,
        feature_names=list(FEATURE_NAMES),
        mode="regression",
        random_state=seed,
        discretize_continuous=False,
    )
    result = lime.explain_instance(
        features, model.predict, num_features=len(FEATURE_NAMES), num_samples=LIME_SAMPLES
    )
    return {FEATURE_NAMES[index]: float(weight) for index, weight in result.as_map()[1]}


def explain_row(
    model: XGBRegressor,
    features: FloatArray,
    training_sample: FloatArray | None = None,
    seed: int = 0,
) -> LocalExplanation:
    """SHAP exact sur les arbres : valeur de base + somme des contributions = prédiction."""
    explainer = shap.TreeExplainer(model)
    values = np.asarray(explainer.shap_values(features.reshape(1, -1)), dtype=np.float64)[0]
    base_value = float(np.ravel(explainer.expected_value)[0])
    return LocalExplanation(
        base_value=base_value,
        prediction=base_value + float(values.sum()),
        contributions=[
            FeatureContribution(
                feature=name, value=float(features[column]), contribution=float(values[column])
            )
            for column, name in enumerate(FEATURE_NAMES)
        ],
        lime_weights=lime_weights_of(model, features, training_sample, seed),
    )


def global_importance(model: XGBRegressor, panel: AssetPanel, seed: int) -> dict[str, float]:
    """Moyenne des |SHAP| sur un échantillon fixé du panier."""
    rows = panel.labelled_rows()
    generator = np.random.default_rng(seed)
    sample = generator.choice(rows, size=min(IMPORTANCE_ROWS, rows.size), replace=False)
    values = np.asarray(
        shap.TreeExplainer(model).shap_values(panel.features[sample]), dtype=np.float64
    )
    means = np.abs(values).mean(axis=0)
    return {name: float(means[column]) for column, name in enumerate(FEATURE_NAMES)}
