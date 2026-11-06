"""L'agent de trading (IA-AGT-01 à 04, ADR-028 D13) : ses règles, sans apprentissage.

L'agent décide à chaque clôture : conserver, acheter ou vendre, tout le capital ou rien. Il ne voit
que ce qui est connu ce soir-là. Tout ici se vérifie à la main : la récompense (F-AI-17), les
performances (F-AI-18), les deux références, et la stratégie proposée pour chaque régime.
"""

import math
from dataclasses import dataclass
from enum import IntEnum

import numpy as np
import numpy.typing as npt

from app.domain.market_signals import Regime

FloatArray = npt.NDArray[np.float64]

TRADING_DAYS_PER_YEAR = 252
# Une baisse nouvelle compte moitié plus que son seul rendement : l'agent évite les creux
# Un point de baisse maximale coûte un point de rendement
RISK_AVERSION = 1.0
EXPLANATION_METHOD = (
    "SHAP (KernelExplainer) sur la confiance dans l'action retenue, face aux séances "
    "d'entraînement ; LIME contrôle les changements de position."
)
SHORT_AVERAGE = 20
LONG_AVERAGE = 50


class AgentAction(IntEnum):
    HOLD = 0
    BUY = 1
    SELL = 2


ACTION_LABELS = {
    AgentAction.HOLD: "Conserver",
    AgentAction.BUY: "Acheter",
    AgentAction.SELL: "Vendre",
}


def is_invested_after(action: AgentAction, is_invested: bool) -> bool:
    """Acheter investit tout, vendre sort de tout, conserver ne change rien."""
    if action is AgentAction.HOLD:
        return is_invested
    return action is AgentAction.BUY


def drawdown_of(value: float, peak: float) -> float:
    """La baisse depuis le plus haut, de 0 (au plus haut) à 1."""
    return 1 - value / peak


def step_reward(
    value_before: float, value_after: float, peak_before: float, worst_drawdown_before: float
) -> float:
    """F-AI-17 : le rendement logarithmique, moins la baisse record nouvellement atteinte.

    r = ln(V1 / V0) - λ · max(0, D1 - Dmax), où D est la baisse depuis le plus haut et Dmax la pire
    baisse de l'épisode. Chaque point de baisse maximale ne coûte qu'une fois : sur un épisode, la
    somme vaut ln(Vfin / Vdébut) - λ · baisse maximale. Une pénalité sur chaque jour de baisse
    coûterait plus que le rendement moyen d'une action, et apprendrait à ne jamais investir.
    """
    peak_after = max(peak_before, value_after)
    record = max(0.0, drawdown_of(value_after, peak_after) - worst_drawdown_before)
    return math.log(value_after / value_before) - RISK_AVERSION * record


@dataclass(frozen=True)
class Performance:
    """F-AI-18, sur des valeurs quotidiennes parties de 1."""

    total_return: float
    annual_volatility: float
    sharpe: float
    max_drawdown: float
    trades: int
    exposure: float


def performance_of(values: FloatArray, invested: npt.NDArray[np.bool_]) -> Performance:
    """Rendement total, volatilité et Sharpe annualisés (sans taux sans risque), plus forte baisse,
    nombre d'allers ou de retours, part des séances investies. Une VaR se dit perte positive ; ici
    la plus forte baisse aussi."""
    log_returns = np.diff(np.log(values))
    deviation = float(log_returns.std(ddof=1)) if log_returns.size > 1 else 0.0
    annual_factor = math.sqrt(TRADING_DAYS_PER_YEAR)
    peaks = np.maximum.accumulate(values)
    trades = int(np.count_nonzero(np.diff(invested.astype(np.int8)))) + int(invested[0])
    return Performance(
        total_return=float(values[-1] / values[0] - 1),
        annual_volatility=deviation * annual_factor,
        sharpe=float(log_returns.mean()) / deviation * annual_factor if deviation > 0 else 0.0,
        max_drawdown=float((1 - values / peaks).max()),
        trades=trades,
        exposure=float(invested.mean()),
    )


def value_curve(
    closes: FloatArray, invested: npt.NDArray[np.bool_], cost_ratios: FloatArray
) -> FloatArray:
    """La valeur, partie de 1, d'une suite de positions prises à chaque clôture.

    `invested[t]` : la position gardée de t à t+1. Chaque changement paie son coût à la clôture t.
    """
    values = np.ones(len(closes), dtype=np.float64)
    was_invested = False
    value = 1.0
    for today in range(len(closes) - 1):
        if bool(invested[today]) != was_invested:
            value *= 1 - float(cost_ratios[today])
            was_invested = bool(invested[today])
        if was_invested:
            value *= float(closes[today + 1] / closes[today])
        values[today + 1] = value
    return values


def buy_and_hold_positions(sessions: int) -> npt.NDArray[np.bool_]:
    """La référence la plus simple : acheter le premier jour et ne plus rien faire."""
    return np.ones(sessions, dtype=np.bool_)


def crossover_positions(closes: FloatArray, first: int, last: int) -> npt.NDArray[np.bool_]:
    """L'autre référence : investi tant que la moyenne des 20 séances passe au-dessus de celle des
    50. Chaque jour de `first` à `last` (exclu) ne lit que les clôtures déjà connues."""
    positions = np.zeros(last - first, dtype=np.bool_)
    for row, today in enumerate(range(first, last)):
        if today + 1 >= LONG_AVERAGE:
            short = closes[today + 1 - SHORT_AVERAGE : today + 1].mean()
            long = closes[today + 1 - LONG_AVERAGE : today + 1].mean()
            positions[row] = bool(short > long)
    return positions


STRATEGY_OF_REGIME = {
    Regime.CALM_RISE: "Rester investi : la tendance monte et le marché est calme.",
    Regime.AGITATED_RISE: "Rester investi avec un stop suiveur : la hausse reste agitée.",
    Regime.CALM_FALL: "Alléger et attendre : la tendance baisse sans panique.",
    Regime.AGITATED_FALL: "Rester en liquidités : le marché baisse et s'agite.",
}
REGIME_LABELS = {
    Regime.CALM_RISE: "Hausse calme",
    Regime.AGITATED_RISE: "Hausse agitée",
    Regime.CALM_FALL: "Baisse calme",
    Regime.AGITATED_FALL: "Baisse agitée",
}

FEATURE_LABELS = {
    "rendement_1j": "le rendement du jour",
    "rendement_5j": "le rendement sur 5 séances",
    "rendement_20j": "le rendement sur 20 séances",
    "volatilite_20j": "la volatilité sur 20 séances",
    "rsi_14": "le RSI sur 14 séances",
    "ecart_moyenne_20j": "l'écart à la moyenne des 20 séances",
    "ecart_moyenne_50j": "l'écart à la moyenne des 50 séances",
    "volume_relatif_20j": "le volume du jour",
    "sentiment_actif_7j": "le sentiment des actualités sur l'actif",
    "sentiment_marche_7j": "le sentiment des actualités sur le marché",
}
SHOWN_REASONS = 2


@dataclass(frozen=True)
class Contribution:
    """Ce qu'une variable a pesé dans une décision : `effect` est l'écart de confiance observé en
    remettant la variable à sa moyenne (F-AI-19)."""

    feature: str
    value: float
    effect: float


def strongest_pushes(contributions: list[Contribution]) -> list[Contribution]:
    """Les variables qui ont le plus poussé vers cette action : un effet négatif la freinait."""
    pushes = [item for item in contributions if item.effect > 0]
    return sorted(pushes, key=lambda item: (-item.effect, item.feature))[:SHOWN_REASONS]


def decision_reasons(contributions: list[Contribution]) -> str:
    """Ce qui a le plus porté une décision, en français simple."""
    reasons = [FEATURE_LABELS[item.feature] for item in strongest_pushes(contributions)]
    if not reasons:
        return "Aucune variable ne se détache : l'agent suit sa préférence moyenne."
    return f"Surtout {', puis '.join(reasons)}."
