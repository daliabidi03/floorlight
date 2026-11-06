"""Juger une probabilité (ACT-03, F-ACT-09) : score de Brier et courbe de calibration."""

from dataclasses import dataclass

import numpy as np

from app.domain.pricing import FloatArray


def brier_score(observed: FloatArray, probabilities: FloatArray) -> float:
    """La moyenne de (p - y) au carré : 0 pour une prévision parfaite."""
    return float(np.mean((probabilities - observed) ** 2))


@dataclass(frozen=True)
class CalibrationCurve:
    predicted: list[float]
    observed: list[float]


def calibration_curve(
    observed: FloatArray, probabilities: FloatArray, bins: int
) -> CalibrationCurve:
    """Des tranches de même taille : la moyenne annoncée, et ce qui est arrivé vraiment."""
    order = np.argsort(probabilities, kind="stable")
    groups = np.array_split(order, bins)
    return CalibrationCurve(
        predicted=[float(probabilities[group].mean()) for group in groups],
        observed=[float(observed[group].mean()) for group in groups],
    )
