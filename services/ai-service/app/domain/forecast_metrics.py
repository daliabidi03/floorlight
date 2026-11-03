"""Mesures d'une prédiction hors échantillon et son intervalle (ADR-028 D4, F-AI-02, F-AI-03)."""

import math
from dataclasses import dataclass

import numpy as np
import numpy.typing as npt

# Intervalle à 80 % : du 10e au 90e centile des erreurs passées
INTERVAL_LEVEL = 0.8

FloatArray = npt.NDArray[np.float64]


@dataclass(frozen=True)
class ForecastScores:
    mean_absolute_error: float
    direction_accuracy: float
    interval_coverage: float
    predictions: int


@dataclass(frozen=True)
class ResidualInterval:
    """Écarts à ajouter à une prédiction : [prédiction + lower, prédiction + upper]."""

    lower: float
    upper: float
    level: float


def residual_interval(
    actual: FloatArray, predicted: FloatArray, level: float = INTERVAL_LEVEL
) -> ResidualInterval:
    """Quantiles empiriques des erreurs (réel - prédit) : l'intervalle ne suppose aucune loi."""
    residuals = actual - predicted
    tail = (1 - level) / 2
    return ResidualInterval(
        lower=float(np.quantile(residuals, tail)),
        upper=float(np.quantile(residuals, 1 - tail)),
        level=level,
    )


def score(
    actual: FloatArray, predicted: FloatArray, lower: FloatArray, upper: FloatArray
) -> ForecastScores:
    """Erreur absolue moyenne, part des bonnes directions (un mouvement nul ne compte pas), part
    des réels tombés dans leur intervalle. Chaque intervalle vient des seules erreurs connues avant
    sa prédiction : la couverture n'est pas mesurée sur les erreurs qui l'ont fixée."""
    if len(actual) == 0 or not len(actual) == len(predicted) == len(lower) == len(upper):
        raise ValueError("Autant de réels que de prédictions et de bornes, au moins un")
    moved = actual != 0
    directions = np.sign(actual[moved]) == np.sign(predicted[moved])
    inside = (actual >= lower) & (actual <= upper)
    return ForecastScores(
        mean_absolute_error=float(np.mean(np.abs(actual - predicted))),
        direction_accuracy=float(directions.mean()) if moved.any() else math.nan,
        interval_coverage=float(inside.mean()),
        predictions=len(actual),
    )
