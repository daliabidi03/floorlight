"""Explications d'une prédiction de tendance (XAI-INT, XAI-VIS, ADR-028 D6).

- XGBoost : SHAP exact sur les arbres (TreeExplainer).
- LSTM : SHAP générique (KernelExplainer) sur les variables du dernier jour, les 19 jours d'avant
  restant ceux de l'historique ; le fond est un échantillon fixé de l'entraînement.
- ARIMA(1,0,0) : forme fermée, 5μ + Σφ^k (r - μ) : le dernier rendement porte toute la variation.
- Référence naïve : aucune variable, la prévision est sa valeur de base.
Dans tous les cas, valeur de base + somme des contributions = prédiction (test).
LIME complète SHAP pour les modèles à variables : poids d'un modèle linéaire local.
"""

from collections.abc import Callable
from dataclasses import dataclass

import numpy as np
import numpy.typing as npt
import shap
import torch
from lime.lime_tabular import LimeTabularExplainer

from app.domain.trend_features import FEATURE_NAMES, HORIZON_SESSIONS, TrendDataset
from app.ml.trend_models import (
    ARIMA_CODE,
    LSTM,
    NAIVE,
    XGBOOST,
    ArimaReturns,
    LstmTrend,
    NaiveDrift,
    TrendModel,
    XGBoostTrend,
)

FloatArray = npt.NDArray[np.float64]
IntArray = npt.NDArray[np.int64]

# Fond des explications génériques : 25 lignes d'entraînement tirées avec la graine
BACKGROUND_ROWS = 25
KERNEL_SAMPLES = 150
LIME_SAMPLES = 400
# Rang de la variable que lit l'ARIMA : le rendement de la dernière séance
LAST_RETURN = FEATURE_NAMES.index("rendement_1j")


@dataclass(frozen=True)
class FeatureContribution:
    feature: str
    value: float
    contribution: float


@dataclass(frozen=True)
class LocalExplanation:
    base_value: float
    prediction: float
    contributions: list[FeatureContribution]
    lime_weights: dict[str, float]


def global_importance(
    model: TrendModel, dataset: TrendDataset, rows: IntArray, seed: int
) -> dict[str, float]:
    """Importance moyenne de chaque variable (moyenne des |SHAP|) sur un échantillon fixé."""
    sample = _sample(rows, seed)
    values = [explain(model, dataset, int(row), rows, seed, with_lime=False) for row in sample]
    return {
        name: float(np.mean([abs(item.contributions[index].contribution) for item in values]))
        for index, name in enumerate(FEATURE_NAMES)
    }


def _sample(rows: IntArray, seed: int) -> IntArray:
    size = min(BACKGROUND_ROWS, len(rows))
    chosen = np.random.default_rng(seed).choice(rows, size=size, replace=False)
    return np.sort(chosen).astype(np.int64)


def _contributions(
    dataset: TrendDataset, row: int, values: FloatArray
) -> list[FeatureContribution]:
    return [
        FeatureContribution(name, float(dataset.features[row, index]), float(values[index]))
        for index, name in enumerate(FEATURE_NAMES)
    ]


def _last_day_predictor(
    model: LstmTrend, dataset: TrendDataset, row: int
) -> Callable[[FloatArray], FloatArray]:
    """Prédiction du LSTM quand seules les variables du dernier jour changent."""
    history = model.sequences(dataset, np.array([row], dtype=np.int64))[0]

    def predict(last_days: FloatArray) -> FloatArray:
        scaled = (last_days - model.feature_mean) / model.feature_scale
        batch = history.repeat(len(last_days), 1, 1).clone()
        batch[:, -1, :] = torch.tensor(scaled, dtype=torch.float32)
        return model.predict_sequences(batch)

    return predict


def _arima_predictor(model: ArimaReturns) -> Callable[[FloatArray], FloatArray]:
    """La prévision de l'ARIMA lue sur les variables : son rendement du jour est rendement_1j."""

    def predict(features: FloatArray) -> FloatArray:
        last_returns = features[:, LAST_RETURN]
        return HORIZON_SESSIONS * model.mean + model.horizon_weight() * (last_returns - model.mean)

    return predict


def explain(
    model: TrendModel,
    dataset: TrendDataset,
    row: int,
    training_rows: IntArray,
    seed: int,
    with_lime: bool = True,
) -> LocalExplanation:
    single = np.array([row], dtype=np.int64)
    prediction = float(model.predict(dataset, single)[0])
    zero = np.zeros(len(FEATURE_NAMES))
    if model.code == NAIVE and isinstance(model, NaiveDrift):
        return LocalExplanation(model.drift, prediction, _contributions(dataset, row, zero), {})
    background = dataset.features[_sample(training_rows, seed)]
    if model.code == ARIMA_CODE and isinstance(model, ArimaReturns):
        # Forme fermée, exacte : seul le dernier rendement (la variable rendement_1j) compte
        values = zero.copy()
        values[LAST_RETURN] = model.horizon_weight() * (
            float(dataset.daily_returns[row]) - model.mean
        )
        base = prediction - float(values.sum())
        predict_function = _arima_predictor(model)
    elif model.code == XGBOOST and isinstance(model, XGBoostTrend):
        explainer = shap.TreeExplainer(model.model)
        values = np.asarray(explainer.shap_values(dataset.features[single])[0], dtype=np.float64)
        base = float(np.asarray(explainer.expected_value).ravel()[0])
        predict_function = model.model.predict
    elif model.code == LSTM and isinstance(model, LstmTrend):
        predict_function = _last_day_predictor(model, dataset, row)
        kernel = shap.KernelExplainer(predict_function, background, seed=seed)
        values = np.asarray(
            kernel.shap_values(dataset.features[single], nsamples=KERNEL_SAMPLES, silent=True)[0],
            dtype=np.float64,
        )
        base = float(np.asarray(kernel.expected_value).ravel()[0])
    else:
        raise ValueError(f"Modèle sans explication : {model.code}")
    lime_weights: dict[str, float] = {}
    if with_lime:
        lime = LimeTabularExplainer(
            dataset.features[training_rows],
            feature_names=list(FEATURE_NAMES),
            mode="regression",
            random_state=seed,
            discretize_continuous=False,
        )
        result = lime.explain_instance(
            dataset.features[row],
            predict_function,
            num_features=len(FEATURE_NAMES),
            num_samples=LIME_SAMPLES,
        )
        lime_weights = {FEATURE_NAMES[index]: float(weight) for index, weight in result.as_map()[1]}
    return LocalExplanation(base, prediction, _contributions(dataset, row, values), lime_weights)
