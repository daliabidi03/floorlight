"""La répartition d'un portefeuille et sa diversification (EXT-143, F-RSK-14 à F-RSK-16).

- **Répartition :** la part de la valeur totale (liquidités comprises) par instrument, classe
  d'actifs, secteur, zone géographique et devise d'exposition. Chaque dimension somme à 100 %.
- **Ratio de diversification (F-RSK-15) :** moyenne des volatilités des positions, pondérée par
  leur part de la valeur investie, divisée par la volatilité de l'ensemble. 1 : aucune
  diversification (tout bouge ensemble) ; plus il monte, plus les positions se compensent.
- **Corrélations principales (F-RSK-16) :** les paires de positions les plus corrélées, celles qui
  montent et baissent ensemble.
"""

from collections import defaultdict
from collections.abc import Sequence
from dataclasses import dataclass
from enum import StrEnum

import numpy as np

TOP_CORRELATIONS = 3
CURRENCY_CODE_LENGTH = 3
CASH_KEY = "CASH"
CASH_LABEL = "Liquidités"


class AllocationDimension(StrEnum):
    INSTRUMENT = "INSTRUMENT"
    ASSET_CLASS = "ASSET_CLASS"
    SECTOR = "SECTOR"
    ZONE = "ZONE"
    CURRENCY = "CURRENCY"


@dataclass(frozen=True, slots=True)
class AllocationItem:
    """Une position vue par ses cinq dimensions."""

    symbol: str
    value: float
    asset_class: tuple[str, str]
    sector: tuple[str, str]
    zone: tuple[str, str]
    currency: str


@dataclass(frozen=True, slots=True)
class AllocationLine:
    key: str
    label: str
    weight: float


@dataclass(frozen=True, slots=True)
class AllocationGroup:
    dimension: AllocationDimension
    lines: list[AllocationLine]


@dataclass(frozen=True, slots=True)
class CorrelationPair:
    first: str
    second: str
    correlation: float


def exposure_currency(symbol: str, is_currency_pair: bool, currency: str) -> str:
    """Une paire expose à sa devise de base (« EURUSD » : l'euro), comme dans core-api ; le reste,
    à sa devise de cotation."""
    return symbol[:CURRENCY_CODE_LENGTH] if is_currency_pair else currency


def _key(dimension: AllocationDimension, item: AllocationItem) -> tuple[str, str]:
    """La clé et le libellé d'une position dans une dimension."""
    if dimension is AllocationDimension.ASSET_CLASS:
        return item.asset_class
    if dimension is AllocationDimension.SECTOR:
        return item.sector
    if dimension is AllocationDimension.ZONE:
        return item.zone
    if dimension is AllocationDimension.CURRENCY:
        return item.currency, item.currency
    return item.symbol, item.symbol


def allocations(
    items: Sequence[AllocationItem], cash: float, reference_currency: str
) -> list[AllocationGroup]:
    """F-RSK-14 : les parts de chaque dimension, de la plus lourde à la plus légère."""
    total = cash + sum(item.value for item in items)
    if total <= 0:
        return []
    groups = []
    for dimension in AllocationDimension:
        sums: dict[tuple[str, str], float] = defaultdict(float)
        for item in items:
            sums[_key(dimension, item)] += item.value
        if cash > 0:
            # Les liquidités sont dans la devise du portefeuille
            cash_key = (
                (reference_currency, reference_currency)
                if dimension is AllocationDimension.CURRENCY
                else (CASH_KEY, CASH_LABEL)
            )
            sums[cash_key] += cash
        lines = [AllocationLine(key, label, value / total) for (key, label), value in sums.items()]
        groups.append(
            AllocationGroup(dimension, sorted(lines, key=lambda line: line.weight, reverse=True))
        )
    return groups


def diversification_ratio(values: Sequence[float], returns: np.ndarray) -> float | None:
    """F-RSK-15 : somme des parts x volatilités, sur la volatilité du portefeuille investi."""
    weights = np.asarray(values, dtype=np.float64)
    invested = float(np.abs(weights).sum())
    if invested == 0 or returns.ndim != 2 or returns.shape[0] < 2 or len(weights) < 2:
        return None
    weights = weights / invested
    volatilities = returns.std(axis=0, ddof=1)
    portfolio_volatility = float((returns @ weights).std(ddof=1))
    if portfolio_volatility == 0:
        return None
    return float(np.abs(weights) @ volatilities) / portfolio_volatility


def top_correlations(
    symbols: Sequence[str], matrix: Sequence[Sequence[float | None]], count: int = TOP_CORRELATIONS
) -> list[CorrelationPair]:
    """F-RSK-16 : les paires les plus corrélées, de la plus forte à la moins forte."""
    pairs = [
        CorrelationPair(symbols[row], symbols[column], float(value))
        for row, line in enumerate(matrix)
        for column, value in enumerate(line)
        if column > row and value is not None
    ]
    return sorted(pairs, key=lambda pair: pair.correlation, reverse=True)[:count]
