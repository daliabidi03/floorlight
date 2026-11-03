"""Couverture croisée de variance minimale (FOR-04 ; ADR-024 D3).

Fiches : docs/formules.md, F-STR-05 (ratio de couverture) et F-STR-06 (efficacité vérifiée).

On détient une position A d'une valeur V ; on la couvre en vendant un autre instrument B. Le ratio
de couverture de variance minimale est estimé sur la première moitié de la période, puis la
couverture est vérifiée sur la seconde, que l'estimation n'a jamais vue : une couverture jugée sur
ses propres données paraîtrait toujours meilleure qu'elle ne l'est.

Rendements simples journaliers (`simpleReturn`) ; annualisation sur 252 séances. Calculs
statistiques en nombres à virgule flottante (CLAUDE.md §9).
"""

import math
from dataclasses import dataclass

import numpy as np

from app.domain.risk_metrics import TRADING_DAYS_PER_YEAR, FloatArray

# Au moins trois mois de rendements dans chaque moitié
MIN_RETURNS_PER_HALF = 60


@dataclass(frozen=True, slots=True)
class HedgeEstimate:
    """Ce que l'estimation apprend : le ratio h* et la corrélation des rendements."""

    ratio: float
    correlation: float

    @property
    def in_sample_effectiveness(self) -> float:
        """Part de la variance que la couverture supprimerait sur la période d'estimation : rho²."""
        return self.correlation**2


def estimate_hedge(exposure_returns: FloatArray, hedge_returns: FloatArray) -> HedgeEstimate | None:
    """h* = cov(rA, rB) / var(rB) (estimateurs sans biais, n - 1) ; None si B n'a jamais bougé ou
    si A n'a jamais bougé (la corrélation n'existe pas)."""
    if exposure_returns.size < 2 or exposure_returns.size != hedge_returns.size:
        return None
    hedge_variance = float(np.var(hedge_returns, ddof=1))
    exposure_variance = float(np.var(exposure_returns, ddof=1))
    if hedge_variance == 0 or exposure_variance == 0:
        return None
    covariance = float(np.cov(exposure_returns, hedge_returns, ddof=1)[0, 1])
    return HedgeEstimate(
        ratio=covariance / hedge_variance,
        correlation=covariance / math.sqrt(hedge_variance * exposure_variance),
    )


def hedge_units(ratio: float, exposure_value: float, hedge_price: float) -> int:
    """Unités de B à vendre (négatif : à acheter) : h* x V / prix de B, à l'unité près."""
    return round(ratio * exposure_value / hedge_price)


@dataclass(frozen=True, slots=True)
class HedgeVerification:
    """La couverture sur la période de vérification : valeurs de la position seule et couverte,
    et ce que la couverture a changé au risque."""

    unhedged_values: FloatArray
    hedged_values: FloatArray
    # Volatilité annualisée des variations journalières, en part de la valeur de départ
    unhedged_volatility: float
    hedged_volatility: float
    # 1 - variance couverte / variance seule (négatif : la couverture a ajouté du risque)
    variance_reduction: float
    # Pire variation d'une journée (négative : une perte)
    unhedged_worst_day: float
    hedged_worst_day: float


def verify_hedge(
    exposure_prices: FloatArray,
    hedge_prices: FloatArray,
    exposure_value: float,
    units: int,
) -> HedgeVerification:
    """Position A de valeur `exposure_value` au premier jour, à quantité constante ; couverture :
    `units` unités de B vendues ce jour-là. Valeur couverte = valeur de A - units x (prix de B -
    prix de B au premier jour)."""
    exposure_units = exposure_value / exposure_prices[0]
    unhedged = exposure_units * exposure_prices
    hedged = unhedged - units * (hedge_prices - hedge_prices[0])
    unhedged_changes = np.diff(unhedged)
    hedged_changes = np.diff(hedged)
    unhedged_variance = float(np.var(unhedged_changes, ddof=1))
    hedged_variance = float(np.var(hedged_changes, ddof=1))
    annualization = math.sqrt(TRADING_DAYS_PER_YEAR) / exposure_value
    return HedgeVerification(
        unhedged_values=unhedged,
        hedged_values=hedged,
        unhedged_volatility=math.sqrt(unhedged_variance) * annualization,
        hedged_volatility=math.sqrt(hedged_variance) * annualization,
        variance_reduction=1 - hedged_variance / unhedged_variance if unhedged_variance else 0.0,
        unhedged_worst_day=float(unhedged_changes.min()),
        hedged_worst_day=float(hedged_changes.min()),
    )


@dataclass(frozen=True, slots=True)
class HedgeSplit:
    """Les indices des séances : estimation [0, middle], vérification [middle, fin] ; la séance
    du milieu termine l'une et ouvre l'autre (le jour où la couverture est posée)."""

    middle: int


def split_sessions(session_count: int) -> HedgeSplit | None:
    """Moitié des rendements pour estimer, moitié pour vérifier ; None si une moitié aurait moins
    de `MIN_RETURNS_PER_HALF` rendements."""
    returns = session_count - 1
    if returns < 2 * MIN_RETURNS_PER_HALF:
        return None
    return HedgeSplit(middle=returns // 2)
