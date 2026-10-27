"""Corrélations par défaut entre les facteurs de risque du mode Simulé (ADR-007 D5).

Ordres de grandeur usuels, choisis pour l'apprentissage (pas une estimation) : les actions d'une
même place évoluent ensemble, l'or et l'argent aussi, l'EUR/USD et l'USD/CHF en sens contraire…
Dès qu'un historique est importé (tranche 3), une matrice estimée sur les données les remplace.
"""

from collections.abc import Mapping, Sequence

import numpy as np
from numpy.typing import NDArray

from app.domain.instrument import AssetClass

SAME_MARKET_EQUITIES = 0.45
CROSS_MARKET_EQUITIES = 0.30
SHRINKAGE_STEP = 0.05

# Paires connues, dans les deux sens. Les autres paires valent 0 (ou la règle des actions).
KNOWN_PAIRS: dict[frozenset[str], float] = {
    frozenset({"GC", "SI"}): 0.75,
    frozenset({"SI", "HG"}): 0.40,
    frozenset({"GC", "HG"}): 0.30,
    frozenset({"CL", "NG"}): 0.25,
    frozenset({"CL", "TTE"}): 0.50,
    frozenset({"HG", "AIR"}): 0.20,
    frozenset({"EURUSD", "GBPUSD"}): 0.65,
    frozenset({"EURUSD", "USDCHF"}): -0.80,
    frozenset({"EURUSD", "USDJPY"}): -0.35,
    frozenset({"GBPUSD", "USDCHF"}): -0.55,
    frozenset({"USDJPY", "USDCHF"}): 0.45,
    frozenset({"EURUSD", "EURGBP"}): 0.30,
    frozenset({"GBPUSD", "EURGBP"}): -0.45,
    frozenset({"CURVE-USD-LEVEL", "CURVE-EUR-LEVEL"}): 0.55,
    frozenset({"CURVE-USD-SLOPE", "CURVE-EUR-SLOPE"}): 0.30,
    frozenset({"CURVE-USD-LEVEL", "USDJPY"}): 0.30,
}


def default_correlation(
    drivers: Sequence[str],
    asset_classes: Mapping[str, AssetClass],
    markets: Mapping[str, str],
) -> NDArray[np.float64]:
    """Matrice de corrélation des `drivers` (symboles et facteurs de courbe), définie positive."""
    size = len(drivers)
    matrix = np.eye(size)
    for row in range(size):
        for column in range(row + 1, size):
            value = _pair_correlation(drivers[row], drivers[column], asset_classes, markets)
            matrix[row, column] = matrix[column, row] = value
    return shrink_until_positive_definite(matrix)


def _pair_correlation(
    first: str, second: str, asset_classes: Mapping[str, AssetClass], markets: Mapping[str, str]
) -> float:
    known = KNOWN_PAIRS.get(frozenset({first, second}))
    if known is not None:
        return known
    if (
        asset_classes.get(first) is AssetClass.EQUITY
        and asset_classes.get(second) is AssetClass.EQUITY
    ):
        same_market = markets.get(first) == markets.get(second)
        return SAME_MARKET_EQUITIES if same_market else CROSS_MARKET_EQUITIES
    return 0.0


def is_positive_definite(matrix: NDArray[np.float64]) -> bool:
    try:
        np.linalg.cholesky(matrix)
    except np.linalg.LinAlgError:
        return False
    return True


def shrink_until_positive_definite(matrix: NDArray[np.float64]) -> NDArray[np.float64]:
    """Rapproche la matrice de l'identité, (1 - a)·R + a·I, jusqu'à la rendre définie positive.

    La part a de l'identité augmente par pas de 5 % : les corrélations gardent leur signe et
    leur ordre, elles sont seulement atténuées. Une matrice déjà définie positive reste inchangée.
    """
    identity = np.eye(matrix.shape[0])
    shrinkage = 0.0
    shrunk = matrix
    while not is_positive_definite(shrunk):
        shrinkage += SHRINKAGE_STEP
        shrunk = (1 - shrinkage) * matrix + shrinkage * identity
    return shrunk
