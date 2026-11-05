"""Covariance et rendements attendus d'un portefeuille (IA-PRD-02, ADR-028 D12, F-AI-15)."""

import numpy as np
import numpy.typing as npt
from sklearn.covariance import LedoitWolf

from app.domain.portfolio_optimisation import TRADING_DAYS_PER_YEAR

FloatArray = npt.NDArray[np.float64]


def annual_covariance(daily_log_returns: FloatArray) -> FloatArray:
    """Covariance rétrécie vers une matrice simple : l'échantillon d'un an seul serait instable."""
    estimator = LedoitWolf().fit(daily_log_returns)
    return np.asarray(estimator.covariance_ * TRADING_DAYS_PER_YEAR, dtype=np.float64)


def annual_return_of(log_return: float, horizon_sessions: int) -> float:
    """Un rendement logarithmique sur `horizon_sessions` séances, ramené à l'année."""
    return log_return * TRADING_DAYS_PER_YEAR / horizon_sessions
