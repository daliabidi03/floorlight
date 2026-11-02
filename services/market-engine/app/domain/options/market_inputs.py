"""Volatilité et taux donnés au modèle de Black-Scholes, tirés des données du moteur (FOR-04).

Fiche : docs/formules.md, F-OPT-03.

- Volatilité historique : écart-type des rendements logarithmiques journaliers (`logReturn`,
  estimateur sans biais, n - 1) fois √252, sur la dernière année de séances.
- Taux : le taux directeur publié est un taux annuel ; le modèle attend un taux continu,
  r = ln(1 + taux annuel).
"""

import math
from collections.abc import Sequence

import numpy as np

from app.domain.risk_metrics import TRADING_DAYS_PER_YEAR, FloatArray

# Au moins trois mois de séances pour estimer une volatilité
MIN_VOLATILITY_RETURNS = 60


def log_returns(closes: Sequence[float]) -> FloatArray:
    """Rendement logarithmique de chaque séance : ln(P(t) / P(t-1))."""
    series = np.asarray(closes, dtype=np.float64)
    return np.asarray(np.log(series[1:] / series[:-1]), dtype=np.float64)


def historical_volatility(closes: Sequence[float]) -> float | None:
    """Volatilité annualisée des clôtures ; None sous `MIN_VOLATILITY_RETURNS` rendements ou si
    le cours n'a jamais bougé (le modèle n'a alors rien à estimer)."""
    returns = log_returns(closes)
    if returns.size < MIN_VOLATILITY_RETURNS:
        return None
    volatility = float(np.std(returns, ddof=1) * math.sqrt(TRADING_DAYS_PER_YEAR))
    return volatility if volatility > 0 else None


def continuous_rate(annual_rate: float) -> float:
    """Taux continu équivalent à un taux annuel : ln(1 + taux annuel)."""
    return math.log1p(annual_rate)
