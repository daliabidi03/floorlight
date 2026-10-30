"""Quels instruments ont un historique réel assez complet pour y rejouer des clients (ADR-017).

Les clients de démonstration passent leurs ordres aux prix historiques réels. Un instrument dont
l'historique de la période est synthétique, ou réel mais trop troué, en est écarté : rejouer un
ordre sur un prix inventé tromperait.
"""

from collections.abc import Mapping
from datetime import date

# Au moins 90 % des séances de sa place sur la période : un jour manquant çà et là reste admis
MINIMUM_COVERAGE = 0.9


def covered_symbols(
    days_by_symbol: Mapping[str, set[date]],
    sessions_by_symbol: Mapping[str, set[date]],
    minimum_coverage: float = MINIMUM_COVERAGE,
) -> set[str]:
    """Les symboles qui ont un prix réel pour au moins `minimum_coverage` des séances que le
    calendrier de leur place prévoit sur la période (`sessions_by_symbol`)."""
    return {
        symbol
        for symbol, days in days_by_symbol.items()
        if sessions_by_symbol.get(symbol)
        and len(days & sessions_by_symbol[symbol])
        >= minimum_coverage * len(sessions_by_symbol[symbol])
    }
