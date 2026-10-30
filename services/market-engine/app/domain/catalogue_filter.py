"""Filtres, comptes et pages du catalogue (étape D, ADR-016 D9) : règles pures.

L'écran Marchés montre une page d'instruments à la fois (pagination du serveur) et propose des
filtres par classe d'actif, place, secteur et devise. Chaque option de filtre porte le nombre
d'instruments du catalogue qui la portent, pour que l'écran l'affiche à côté.
"""

from collections import Counter
from collections.abc import Callable, Sequence
from dataclasses import dataclass

from app.domain.instrument import AssetClass, Instrument, matches_query
from app.domain.sector_taxonomy import Sector

MAX_PAGE_SIZE = 200


@dataclass(frozen=True, slots=True)
class CatalogueFilter:
    """Filtres combinés (« et ») ; un filtre vide ne restreint rien."""

    asset_class: AssetClass | None = None
    market_code: str | None = None
    sector: Sector | None = None
    currency: str | None = None
    query: str | None = None

    def accepts(self, instrument: Instrument) -> bool:
        return (
            (self.asset_class is None or instrument.asset_class is self.asset_class)
            and (self.market_code is None or instrument.market_code == self.market_code)
            and (self.sector is None or instrument.sector is self.sector)
            and (self.currency is None or instrument.currency == self.currency)
            and (not self.query or not self.query.strip() or matches_query(instrument, self.query))
        )


@dataclass(frozen=True, slots=True)
class FacetCount:
    value: str
    count: int


@dataclass(frozen=True, slots=True)
class CatalogueFacets:
    """Options de chaque filtre et leur nombre d'instruments, dans l'ordre des plus nombreux."""

    asset_classes: list[FacetCount]
    markets: list[FacetCount]
    sectors: list[FacetCount]
    currencies: list[FacetCount]


@dataclass(frozen=True, slots=True)
class InstrumentPage:
    items: list[Instrument]
    page: int
    size: int
    total_count: int


def _counts(
    instruments: Sequence[Instrument], key: Callable[[Instrument], str | None]
) -> list[FacetCount]:
    counter = Counter(value for value in map(key, instruments) if value is not None)
    return [
        FacetCount(value, count)
        for value, count in sorted(counter.items(), key=lambda item: (-item[1], item[0]))
    ]


def facets_of(instruments: Sequence[Instrument]) -> CatalogueFacets:
    return CatalogueFacets(
        asset_classes=_counts(instruments, lambda item: item.asset_class.value),
        markets=_counts(instruments, lambda item: item.market_code),
        sectors=_counts(instruments, lambda item: item.sector.value if item.sector else None),
        currencies=_counts(instruments, lambda item: item.currency),
    )


def page_of(instruments: Sequence[Instrument], page: int, size: int) -> InstrumentPage:
    """La page `page` (à partir de 0) de `size` instruments ; au-delà de la fin, une page vide."""
    if page < 0 or not 1 <= size <= MAX_PAGE_SIZE:
        raise ValueError(f"page ≥ 0 et taille entre 1 et {MAX_PAGE_SIZE} attendues")
    start = page * size
    return InstrumentPage(list(instruments[start : start + size]), page, size, len(instruments))
