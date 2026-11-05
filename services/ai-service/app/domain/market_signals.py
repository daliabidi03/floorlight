"""Régimes de marché et anomalies par z-score (IA-PRD-03, ADR-028 D8, F-AI-06, F-AI-07).

Tout est calculé jour par jour avec les seules séances déjà connues : un signal du jour t ne change
jamais quand les séances suivantes arrivent (test dédié). Les règles restent lisibles : un élève
peut refaire chaque régime et chaque z-score à la main.
"""

import math
from dataclasses import dataclass
from enum import StrEnum
from statistics import median

import numpy as np
import numpy.typing as npt

FloatArray = npt.NDArray[np.float64]

TREND_WINDOW = 50
VOLATILITY_WINDOW = 20
# Une année de séances pour dire ce qu'est une volatilité « normale » pour cet actif
VOLATILITY_MEMORY = 252
# Agité : volatilité 25 % au-dessus de sa médiane de l'année écoulée
AGITATED_RATIO = 1.25
# Le premier jour qui a sa tendance et sa volatilité : la mémoire n'est pas encore pleine ensuite
REGIME_WARM_UP = TREND_WINDOW + VOLATILITY_WINDOW

ZSCORE_WINDOW = 60
ZSCORE_THRESHOLD = 3.0


class Regime(StrEnum):
    CALM_RISE = "CALM_RISE"
    AGITATED_RISE = "AGITATED_RISE"
    CALM_FALL = "CALM_FALL"
    AGITATED_FALL = "AGITATED_FALL"


@dataclass(frozen=True)
class RegimeOfDay:
    day: str
    regime: Regime
    # Écart de la clôture à sa moyenne des 50 séances
    trend_gap: float
    # Volatilité des 20 séances rapportée à sa médiane de l'année écoulée
    volatility_ratio: float


@dataclass(frozen=True)
class RegimeSpan:
    regime: Regime
    first_day: str
    last_day: str
    sessions: int


@dataclass(frozen=True)
class ZScoreAnomaly:
    day: str
    log_return: float
    z_score: float


def log_returns(closes: FloatArray) -> FloatArray:
    """`returns[i]` : rendement logarithmique de la séance i + 1."""
    return np.diff(np.log(closes))


def _regime_of(trend_gap: float, volatility_ratio: float) -> Regime:
    is_agitated = volatility_ratio >= AGITATED_RATIO
    if trend_gap >= 0:
        return Regime.AGITATED_RISE if is_agitated else Regime.CALM_RISE
    return Regime.AGITATED_FALL if is_agitated else Regime.CALM_FALL


def regimes_by_day(days: list[str], closes: list[float]) -> list[RegimeOfDay]:
    """Le régime de chaque séance, à partir de la séance `REGIME_WARM_UP` (F-AI-06)."""
    if len(days) != len(closes):
        raise ValueError("Jours et clôtures doivent avoir la même longueur")
    prices = np.asarray(closes, dtype=np.float64)
    if prices.size <= REGIME_WARM_UP:
        return []
    returns = log_returns(prices)
    volatilities: list[float] = []
    regimes: list[RegimeOfDay] = []
    for today in range(VOLATILITY_WINDOW, len(prices)):
        window = returns[today - VOLATILITY_WINDOW : today]
        volatilities.append(float(window.std(ddof=1)))
        if today < REGIME_WARM_UP:
            continue
        usual = median(volatilities[-VOLATILITY_MEMORY:])
        ratio = volatilities[-1] / usual if usual > 0 else 1.0
        gap = float(prices[today] / prices[today - TREND_WINDOW + 1 : today + 1].mean() - 1)
        regimes.append(RegimeOfDay(days[today], _regime_of(gap, ratio), gap, ratio))
    return regimes


def regime_spans(regimes: list[RegimeOfDay]) -> list[RegimeSpan]:
    """Les périodes d'un même régime, de la plus ancienne à la plus récente."""
    spans: list[RegimeSpan] = []
    for item in regimes:
        last = spans[-1] if spans else None
        if last is not None and last.regime == item.regime:
            spans[-1] = RegimeSpan(item.regime, last.first_day, item.day, last.sessions + 1)
        else:
            spans.append(RegimeSpan(item.regime, item.day, item.day, 1))
    return spans


def zscore_of_day(returns: FloatArray, row: int) -> float | None:
    """Écart du rendement `row` à la moyenne des 60 précédents, en écarts types (F-AI-07).

    Le jour testé n'entre pas dans sa propre fenêtre : un choc ne cache pas son propre écart.
    """
    if row < ZSCORE_WINDOW:
        return None
    window = returns[row - ZSCORE_WINDOW : row]
    deviation = float(window.std(ddof=1))
    if deviation == 0 or math.isnan(deviation):
        return None
    return (float(returns[row]) - float(window.mean())) / deviation


def zscore_anomalies(days: list[str], closes: list[float]) -> list[ZScoreAnomaly]:
    """Les séances dont le rendement s'écarte de 3 écarts types ou plus."""
    if len(days) != len(closes):
        raise ValueError("Jours et clôtures doivent avoir la même longueur")
    returns = log_returns(np.asarray(closes, dtype=np.float64))
    anomalies = []
    for row in range(len(returns)):
        score = zscore_of_day(returns, row)
        if score is not None and abs(score) >= ZSCORE_THRESHOLD:
            anomalies.append(ZScoreAnomaly(days[row + 1], float(returns[row]), score))
    return anomalies
