"""Les formules du tarif (ACT-01, ADR-038 D4, F-ACT-02 à 05) : prime, franchise, Lorenz, Gini."""

from collections.abc import Sequence
from dataclasses import dataclass
from decimal import ROUND_HALF_EVEN, Decimal

import numpy as np
import numpy.typing as npt

CENT = Decimal("0.01")
FloatArray = npt.NDArray[np.float64]


def to_money(value: float | Decimal) -> Decimal:
    """Un montant arrondi au centime, à l'arrondi bancaire (CLAUDE.md §9)."""
    return Decimal(str(value)).quantize(CENT, rounding=ROUND_HALF_EVEN)


def coverage_factor(
    costs: FloatArray, weights: FloatArray, deductible: float, limit: float | None
) -> float:
    """F-ACT-03 : la part du coût d'un sinistre que le produit indemnise vraiment.

    E[(min(X, L) - d)+] / E[X], sur les sinistres observés : un sinistre sous la franchise ne
    coûte rien à l'assureur, et un sinistre au-dessus du plafond s'arrête au plafond.
    """
    capped = costs if limit is None else np.minimum(costs, limit)
    paid = np.maximum(capped - deductible, 0.0)
    return float(np.average(paid, weights=weights) / np.average(costs, weights=weights))


def commercial_premium(
    pure_premium: Decimal, expense_loading: Decimal, profit_loading: Decimal
) -> Decimal:
    """F-ACT-04 : les chargements sont des parts du tarif, pas de la prime pure."""
    return to_money(pure_premium / (Decimal(1) - expense_loading - profit_loading))


@dataclass(frozen=True)
class LorenzCurve:
    """Part de la charge portée par la part la moins risquée du portefeuille."""

    exposure_shares: list[float]
    claim_shares: list[float]

    def gini(self) -> float:
        """F-ACT-05 : 0 quand le tarif ne classe rien, proche de 1 quand il classe tout."""
        return 1.0 - 2.0 * float(np.trapezoid(self.claim_shares, self.exposure_shares))


def lorenz_curve(
    amounts: FloatArray, predicted: FloatArray, exposures: FloatArray, points: int
) -> LorenzCurve:
    """F-ACT-05 : les contrats classés du moins risqué au plus risqué selon le tarif."""
    order = np.argsort(predicted, kind="stable")
    exposure = np.cumsum(exposures[order])
    claims = np.cumsum(amounts[order])
    shares = np.concatenate(([0.0], exposure / exposure[-1]))
    claim_shares = np.concatenate(([0.0], claims / claims[-1]))
    grid = np.linspace(0.0, 1.0, points)
    return LorenzCurve(grid.tolist(), np.interp(grid, shares, claim_shares).tolist())


def relative_spread(predictions: FloatArray) -> float:
    """F-ACT-06 : la moitié de l'écart entre les réentraînements, en part de leur médiane.

    Une ligne par réentraînement, une colonne par contrat : la médiane sur les contrats.
    """
    low, middle, high = np.percentile(predictions, [10, 50, 90], axis=0)
    return float(np.median((high - low) / (2.0 * middle)))


def premium_sentence(
    premium: float, average: float, contributions: Sequence[tuple[str, float]]
) -> str:
    """La phrase d'un tarif : au-dessus ou en dessous de la moyenne, et le facteur principal."""
    gap = premium - average
    direction = "au-dessus" if gap >= 0 else "en dessous"
    heaviest = max(contributions, key=lambda item: abs(item[1]), default=None)
    opening = f"La prime pure est {_euros(abs(gap))} EUR {direction} de la moyenne du portefeuille"
    if heaviest is None:
        return f"{opening}."
    label, value = heaviest
    sign = "+" if value >= 0 else "-"
    return f"{opening} : le facteur principal est {label.lower()} ({sign}{_euros(abs(value))} EUR)."


def _euros(value: float) -> str:
    return f"{value:.2f}".replace(".", ",")
