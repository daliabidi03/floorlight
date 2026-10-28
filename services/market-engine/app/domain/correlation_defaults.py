"""Corrélations par défaut entre les facteurs de risque du mode Simulé (ADR-007 D5).

Ordres de grandeur usuels, choisis pour l'apprentissage (pas une estimation) : les actions d'une
même place évoluent ensemble, un indice suit les actions de sa région, l'or et l'argent vont de
pair, l'EUR/USD et l'USD/CHF en sens contraire…
Dès qu'un historique est importé (tranche 3), une matrice estimée sur les données les remplace.
"""

from collections.abc import Mapping, Sequence

import numpy as np
from numpy.typing import NDArray

from app.domain.instrument import AssetClass

SAME_MARKET_EQUITIES = 0.45
SAME_REGION_EQUITIES = 0.40
CROSS_MARKET_EQUITIES = 0.30
# Un indice suit de près les actions de sa région ; deux indices de régions différentes, moins
INDEX_AND_REGION_EQUITY = 0.70
# La Bourse de Tunis, petite et peu ouverte aux capitaux étrangers, suit peu les autres places
FRONTIER_MARKET_LINK = 0.10
SHRINKAGE_STEP = 0.05

# Région de chaque place, pour les actions et les indices
REGION_OF_MARKET = {
    "NYSE": "AMERICAS",
    "NASDAQ": "AMERICAS",
    "SAO_PAULO": "AMERICAS",
    "EURONEXT_PARIS": "EUROPE",
    "EURONEXT_AMSTERDAM": "EUROPE",
    "XETRA": "EUROPE",
    "SIX": "EUROPE",
    "TSE": "ASIA",
    "HKEX": "ASIA",
    "TWSE": "ASIA",
    "KRX": "ASIA",
    "NSE": "ASIA",
    "BVMT": "AFRICA",
}
FRONTIER_REGIONS = frozenset({"AFRICA"})
STOCK_CLASSES = frozenset({AssetClass.EQUITY, AssetClass.INDEX})

# Paires connues, dans les deux sens. Les autres paires valent 0 (ou la règle des actions).
KNOWN_PAIRS: dict[frozenset[str], float] = {
    frozenset({"GC", "SI"}): 0.75,
    frozenset({"SI", "HG"}): 0.40,
    frozenset({"GC", "HG"}): 0.30,
    frozenset({"CL", "NG"}): 0.25,
    frozenset({"CL", "BZ"}): 0.90,
    frozenset({"BZ", "NG"}): 0.25,
    frozenset({"CL", "TTE"}): 0.50,
    frozenset({"BZ", "TTE"}): 0.50,
    frozenset({"CL", "XOM"}): 0.55,
    frozenset({"BZ", "XOM"}): 0.55,
    frozenset({"BZ", "PETR4"}): 0.45,
    frozenset({"HG", "VALE3"}): 0.40,
    frozenset({"HG", "AIR"}): 0.20,
    frozenset({"ZW", "ZC"}): 0.60,
    frozenset({"KC", "SB"}): 0.15,
    frozenset({"2330", "005930"}): 0.55,
    frozenset({"2330", "ASML"}): 0.50,
    frozenset({"SPX", "SX5E"}): 0.60,
    frozenset({"EURUSD", "GBPUSD"}): 0.65,
    frozenset({"EURUSD", "USDCHF"}): -0.80,
    frozenset({"EURUSD", "USDJPY"}): -0.35,
    frozenset({"GBPUSD", "USDCHF"}): -0.55,
    frozenset({"USDJPY", "USDCHF"}): 0.45,
    frozenset({"EURUSD", "EURGBP"}): 0.30,
    frozenset({"GBPUSD", "EURGBP"}): -0.45,
    frozenset({"EURUSD", "AUDUSD"}): 0.55,
    frozenset({"EURUSD", "USDCAD"}): -0.45,
    frozenset({"AUDUSD", "USDCAD"}): -0.50,
    frozenset({"AUDUSD", "USDBRL"}): -0.40,
    frozenset({"USDKRW", "USDTWD"}): 0.60,
    frozenset({"USDKRW", "USDINR"}): 0.40,
    # Le dinar est géré face à un panier euro-dollar : USD/TND baisse quand l'EUR/USD monte
    frozenset({"EURUSD", "USDTND"}): -0.60,
    frozenset({"EURUSD", "EURTND"}): 0.40,
    frozenset({"USDTND", "EURTND"}): 0.40,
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
    first_class, second_class = asset_classes.get(first), asset_classes.get(second)
    if first_class not in STOCK_CLASSES or second_class not in STOCK_CLASSES:
        return 0.0
    first_region = REGION_OF_MARKET.get(markets.get(first, ""))
    second_region = REGION_OF_MARKET.get(markets.get(second, ""))
    same_region = first_region is not None and first_region == second_region
    if not same_region and {first_region, second_region} & FRONTIER_REGIONS:
        return FRONTIER_MARKET_LINK
    if AssetClass.INDEX in (first_class, second_class):
        return INDEX_AND_REGION_EQUITY if same_region else CROSS_MARKET_EQUITIES
    if markets.get(first) == markets.get(second):
        return SAME_MARKET_EQUITIES
    return SAME_REGION_EQUITIES if same_region else CROSS_MARKET_EQUITIES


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
