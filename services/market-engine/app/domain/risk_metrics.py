"""Indicateurs de risque et de performance d'une série de valeurs ou de rendements (RSK-02, UI-08).

Fiches : docs/formules.md, F-RSK-01 (rendements, volatilité), F-RSK-05 (Sharpe, Sortino),
F-RSK-06 (drawdown maximal), F-RSK-07 (bêta), F-RSK-08 (concentration), F-RSK-09 (corrélation).

Rendements simples journaliers (`simpleReturn`) ; annualisation sur 252 séances par an. Calculs
statistiques en nombres à virgule flottante (CLAUDE.md §9) ; un indicateur impossible à calculer
(écart-type nul, série trop courte) vaut None, jamais une valeur inventée.
"""

import math
from collections.abc import Sequence

import numpy as np
from numpy.typing import NDArray

TRADING_DAYS_PER_YEAR = 252

FloatArray = NDArray[np.float64]


def simple_returns(values: Sequence[float] | FloatArray) -> FloatArray:
    """Rendement simple de chaque journée : V(t) / V(t-1) - 1."""
    series = np.asarray(values, dtype=np.float64)
    return series[1:] / series[:-1] - 1


def period_return(values: Sequence[float] | FloatArray) -> float:
    """Rendement simple sur toute la période : dernière valeur / première - 1."""
    series = np.asarray(values, dtype=np.float64)
    return float(series[-1] / series[0] - 1)


def annualized_volatility(returns: FloatArray) -> float | None:
    """Écart-type des rendements journaliers (estimateur sans biais, n - 1) fois √252."""
    if returns.size < 2:
        return None
    return float(np.std(returns, ddof=1) * math.sqrt(TRADING_DAYS_PER_YEAR))


def annualized_mean_return(returns: FloatArray) -> float:
    """Moyenne arithmétique des rendements journaliers fois 252."""
    return float(np.mean(returns) * TRADING_DAYS_PER_YEAR)


def sharpe_ratio(returns: FloatArray, risk_free_rate: float) -> float | None:
    """(rendement annualisé - taux sans risque) / volatilité annualisée."""
    volatility = annualized_volatility(returns)
    if volatility is None or volatility == 0:
        return None
    return (annualized_mean_return(returns) - risk_free_rate) / volatility


def downside_deviation(returns: FloatArray, risk_free_rate: float) -> float:
    """Écart à la baisse annualisé : √(moyenne des min(r - rf/252, 0)²) fois √252."""
    shortfalls = np.minimum(returns - risk_free_rate / TRADING_DAYS_PER_YEAR, 0.0)
    return float(math.sqrt(np.mean(shortfalls**2)) * math.sqrt(TRADING_DAYS_PER_YEAR))


def sortino_ratio(returns: FloatArray, risk_free_rate: float) -> float | None:
    """Comme Sharpe, mais seule la volatilité des jours sous le taux sans risque compte."""
    if returns.size < 2:
        return None
    downside = downside_deviation(returns, risk_free_rate)
    if downside == 0:
        return None
    return (annualized_mean_return(returns) - risk_free_rate) / downside


def max_drawdown(values: Sequence[float] | FloatArray) -> float:
    """Plus forte baisse depuis un plus haut : max sur t de (plus haut avant t - V(t)) / plus haut.

    Nombre positif : 0,25 = une baisse de 25 % entre un sommet et le creux qui l'a suivi.
    """
    series = np.asarray(values, dtype=np.float64)
    running_peak = np.maximum.accumulate(series)
    return float(np.max((running_peak - series) / running_peak))


def beta(asset_returns: FloatArray, benchmark_returns: FloatArray) -> float | None:
    """Sensibilité à l'indice de référence : cov(r, r_indice) / var(r_indice)."""
    if asset_returns.size < 2:
        return None
    benchmark_variance = float(np.var(benchmark_returns, ddof=1))
    if benchmark_variance == 0:
        return None
    covariance = float(np.cov(asset_returns, benchmark_returns, ddof=1)[0, 1])
    return covariance / benchmark_variance


def herfindahl_index(values: Sequence[float]) -> float | None:
    """Concentration (indice de Herfindahl-Hirschman) : Σ w², w = part de chaque position.

    De 1/n (n positions de même taille) à 1 (une seule position). None sans position.
    """
    exposures = np.abs(np.asarray(values, dtype=np.float64))
    total = float(exposures.sum())
    if total == 0:
        return None
    return float(np.sum((exposures / total) ** 2))


def correlation_matrix(returns: FloatArray) -> list[list[float | None]]:
    """Corrélations de Pearson des colonnes (une colonne par instrument).

    Une série sans aucune variation n'a pas de corrélation : None plutôt qu'un chiffre inventé.
    """
    count = returns.shape[1]
    deviations = np.std(returns, axis=0, ddof=1)
    matrix: list[list[float | None]] = []
    for row in range(count):
        line: list[float | None] = []
        for column in range(count):
            if deviations[row] == 0 or deviations[column] == 0:
                line.append(None)
            elif row == column:
                line.append(1.0)
            else:
                line.append(float(np.corrcoef(returns[:, row], returns[:, column])[0, 1]))
        matrix.append(line)
    return matrix
