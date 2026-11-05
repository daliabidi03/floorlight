"""Répartitions proposées pour un portefeuille (IA-PRD-02, ADR-028 D12, F-AI-14 à F-AI-16).

Calculs purs sur une matrice de covariance annuelle. Les poids sont positifs et font 1 : la vente à
découvert et le levier restent en dehors, les liquidités aussi.
"""

from collections.abc import Callable
from dataclasses import dataclass

import numpy as np
import numpy.typing as npt
from scipy.optimize import minimize

FloatArray = npt.NDArray[np.float64]

TRADING_DAYS_PER_YEAR = 252
# Aversion au risque moyenne de la littérature : le rendement attendu ne fait pas tout
RISK_AVERSION = 4.0
# Une ligne pèse au plus 40 % ; avec peu de lignes, le double de leur part égale
MAX_LINE_WEIGHT = 0.4
RISK_PARITY_SWEEPS = 500
RISK_PARITY_TOLERANCE = 1e-10


def portfolio_volatility(weights: FloatArray, covariance: FloatArray) -> float:
    return float(np.sqrt(weights @ covariance @ weights))


def risk_shares(weights: FloatArray, covariance: FloatArray) -> FloatArray:
    """La part de chaque ligne dans le risque du portefeuille (F-AI-14) : leur somme fait 1."""
    variance = weights @ covariance @ weights
    return np.asarray(weights * (covariance @ weights) / variance, dtype=np.float64)


def risk_parity_weights(covariance: FloatArray) -> FloatArray:
    """Chaque ligne apporte le même risque (F-AI-14), par descente cyclique sur les coordonnées."""
    size = len(covariance)
    weights = np.full(size, 1.0 / size)
    budget = 1.0 / size
    for _ in range(RISK_PARITY_SWEEPS):
        previous = weights.copy()
        for index in range(size):
            others = covariance[index] @ weights - covariance[index, index] * weights[index]
            variance = covariance[index, index]
            weights[index] = (-others + np.sqrt(others**2 + 4 * variance * budget)) / (2 * variance)
        if np.abs(weights - previous).max() < RISK_PARITY_TOLERANCE:
            break
    return np.asarray(weights / weights.sum(), dtype=np.float64)


def max_weight_of(lines: int) -> float:
    return min(1.0, max(MAX_LINE_WEIGHT, 2.0 / lines))


def mean_variance_weights(expected: FloatArray, covariance: FloatArray, cap: float) -> FloatArray:
    """Markowitz (F-AI-15) : le meilleur rendement attendu moins le coût de son risque."""
    size = len(expected)

    def cost(weights: FloatArray) -> float:
        return float(RISK_AVERSION / 2 * (weights @ covariance @ weights) - expected @ weights)

    def gradient(weights: FloatArray) -> FloatArray:
        return np.asarray(RISK_AVERSION * covariance @ weights - expected, dtype=np.float64)

    start = np.full(size, 1.0 / size)
    result = minimize(
        cost,
        start,
        jac=gradient,
        method="SLSQP",
        bounds=[(0.0, cap)] * size,
        constraints=[{"type": "eq", "fun": lambda weights: weights.sum() - 1.0}],
        options={"maxiter": 500, "ftol": 1e-12},
    )
    if not result.success:
        raise ValueError(f"Optimisation sans solution : {result.message}")
    weights = np.clip(result.x, 0.0, cap)
    return np.asarray(weights / weights.sum(), dtype=np.float64)


@dataclass(frozen=True)
class BacktestScores:
    """Ce qu'une méthode aurait donné, sur des séances qu'elle n'avait pas vues (F-AI-16)."""

    total_return: float
    annual_volatility: float
    max_drawdown: float


def backtest(
    simple_returns: FloatArray,
    weights_of: Callable[[FloatArray], FloatArray],
    lookback: int,
    step: int,
) -> FloatArray:
    """Rendement quotidien d'une méthode rééquilibrée toutes les `step` séances.

    Chaque décision ne lit que les séances d'avant : le passé proche ne connaît pas la suite.
    """
    daily: list[float] = []
    for start in range(lookback, len(simple_returns), step):
        weights = weights_of(simple_returns[:start])
        block = simple_returns[start : start + step]
        daily.extend(float(value) for value in block @ weights)
    return np.asarray(daily, dtype=np.float64)


def backtest_scores(daily: FloatArray) -> BacktestScores:
    wealth = np.cumprod(1.0 + daily)
    peaks = np.maximum.accumulate(wealth)
    return BacktestScores(
        total_return=float(wealth[-1] - 1.0),
        annual_volatility=float(daily.std(ddof=1) * np.sqrt(TRADING_DAYS_PER_YEAR)),
        max_drawdown=float((1.0 - wealth / peaks).max()),
    )
