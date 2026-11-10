"""Filtres, comptes et pages du catalogue (étape D, ADR-016 D9 ; refonte 2, ADR-022 D10) : règles
pures.

L'écran Marchés montre une page d'instruments à la fois (pagination du serveur) et propose des
filtres par classe d'actif, place, secteur, devise, « ouvert maintenant », sens de la variation
du jour et nature de la valeur affichée (officielle, différée, calculée, simulée ; EXT-60). Les
filtres se combinent (« et »). Chaque option porte le nombre d'instruments qu'elle donnerait avec
les autres filtres choisis : un filtre ne compte pas contre ses propres options, on peut donc
toujours passer d'une place à l'autre sans tout effacer.
"""

import unicodedata
from collections import Counter
from collections.abc import Callable, Iterable, Mapping, Sequence
from dataclasses import dataclass, field
from decimal import Decimal
from enum import StrEnum

from app.domain.instrument import AssetClass, Instrument
from app.domain.instrument_search import search
from app.domain.price_provenance import PriceNature
from app.domain.sector_taxonomy import Sector

MAX_PAGE_SIZE = 200


class DayMove(StrEnum):
    """Sens de la variation depuis la clôture de la veille, lu sur la dernière cotation publiée."""

    UP = "UP"
    DOWN = "DOWN"


def day_move_of(change: Decimal) -> DayMove | None:
    """Hausse ou baisse ; un cours inchangé n'a pas de sens."""
    if change > 0:
        return DayMove.UP
    if change < 0:
        return DayMove.DOWN
    return None


@dataclass(frozen=True, slots=True)
class QuoteFigures:
    """Le dernier cours et la clôture de la veille d'un instrument, pour le tri (EXT-22)."""

    price: Decimal
    previous_close: Decimal

    @property
    def day_change_ratio(self) -> Decimal | None:
        """La variation affichée par la liste ; sans clôture de la veille, elle n'existe pas."""
        if self.previous_close <= 0:
            return None
        return self.price / self.previous_close - 1


@dataclass(frozen=True, slots=True)
class LiveState:
    """Ce qui change pendant la séance : les instruments négociables maintenant, le sens de leur
    variation du jour et leurs chiffres. Un instrument sans cotation publiée n'a ni sens ni chiffre.
    """

    tradable_now: frozenset[str] = frozenset()
    moves: Mapping[str, DayMove] = field(default_factory=dict)
    figures: Mapping[str, QuoteFigures] = field(default_factory=dict)
    # Nature de la valeur affichée de chaque instrument qui a une cotation publiée (EXT-60)
    natures: Mapping[str, PriceNature] = field(default_factory=dict)

    def real_share(self, instruments: Sequence[Instrument]) -> float:
        """Part des instruments dont la valeur affichée est réelle : officielle, différée ou
        calculée sur une donnée officielle. Un instrument sans cotation ne compte pas comme réel."""
        if not instruments:
            return 0.0
        real = sum(
            1
            for instrument in instruments
            if self.natures.get(instrument.symbol) not in (None, PriceNature.SIMULATED)
        )
        return real / len(instruments)


class SortColumn(StrEnum):
    NAME = "NAME"
    LAST_PRICE = "LAST_PRICE"
    DAY_CHANGE = "DAY_CHANGE"
    MARKET = "MARKET"
    SECTOR = "SECTOR"
    CURRENCY = "CURRENCY"


class SortDirection(StrEnum):
    ASC = "ASC"
    DESC = "DESC"


@dataclass(frozen=True, slots=True)
class CatalogueSort:
    column: SortColumn
    direction: SortDirection = SortDirection.ASC


class Criterion(StrEnum):
    ASSET_CLASS = "ASSET_CLASS"
    MARKET = "MARKET"
    SECTOR = "SECTOR"
    CURRENCY = "CURRENCY"
    TRADABLE_NOW = "TRADABLE_NOW"
    DAY_MOVE = "DAY_MOVE"
    PRICE_NATURE = "PRICE_NATURE"


@dataclass(frozen=True, slots=True)
class CatalogueFilter:
    """Filtres combinés (« et ») ; un filtre vide ne restreint rien. Le texte, lui, classe aussi
    les instruments : les mieux trouvés d'abord (`filter_catalogue`)."""

    asset_class: AssetClass | None = None
    market_code: str | None = None
    sector: Sector | None = None
    currency: str | None = None
    query: str | None = None
    is_tradable_now: bool = False
    day_move: DayMove | None = None
    price_nature: PriceNature | None = None

    def failed_criteria(self, instrument: Instrument, live: LiveState) -> list[Criterion]:
        """Les filtres choisis que l'instrument ne passe pas ; aucun s'il est retenu."""
        checks = {
            Criterion.ASSET_CLASS: self.asset_class is None
            or instrument.asset_class is self.asset_class,
            Criterion.MARKET: self.market_code is None
            or instrument.market_code == self.market_code,
            Criterion.SECTOR: self.sector is None or instrument.sector is self.sector,
            Criterion.CURRENCY: self.currency is None or instrument.currency == self.currency,
            Criterion.TRADABLE_NOW: not self.is_tradable_now
            or instrument.symbol in live.tradable_now,
            Criterion.DAY_MOVE: self.day_move is None
            or live.moves.get(instrument.symbol) is self.day_move,
            Criterion.PRICE_NATURE: self.price_nature is None
            or live.natures.get(instrument.symbol) is self.price_nature,
        }
        return [criterion for criterion, passes in checks.items() if not passes]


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
    tradable_now: int
    day_moves: list[FacetCount]
    price_natures: list[FacetCount]


@dataclass(frozen=True, slots=True)
class FilteredCatalogue:
    instruments: list[Instrument]
    facets: CatalogueFacets


@dataclass(frozen=True, slots=True)
class InstrumentPage:
    items: list[Instrument]
    page: int
    size: int
    total_count: int


def _counts(
    instruments: Iterable[Instrument], key: Callable[[Instrument], str | None]
) -> list[FacetCount]:
    counter = Counter(value for value in map(key, instruments) if value is not None)
    return [
        FacetCount(value, count)
        for value, count in sorted(counter.items(), key=lambda item: (-item[1], item[0]))
    ]


def _found(instruments: Sequence[Instrument], query: str | None) -> list[Instrument]:
    """Sans texte, le catalogue dans son ordre ; avec un texte, les instruments qui y répondent,
    les mieux trouvés d'abord (symbole, nom, ISIN, secteur, fautes tolérées, ADR-022 D5)."""
    if query is None or not query.strip():
        return list(instruments)
    return [hit.instrument for hit in search(instruments, query, len(instruments))]


def filter_catalogue(
    instruments: Sequence[Instrument], catalogue_filter: CatalogueFilter, live: LiveState
) -> FilteredCatalogue:
    """Les instruments retenus, et les comptes de chaque option avec les autres filtres choisis.

    En un seul passage : un instrument retenu compte pour les options de chaque filtre ; un
    instrument écarté par un seul filtre compte pour les options de ce filtre-là (il serait
    retenu avec une autre de ses options) ; écarté par deux filtres ou plus, il ne compte pas.
    """
    found = _found(instruments, catalogue_filter.query)
    kept: list[Instrument] = []
    counted: dict[Criterion, list[Instrument]] = {criterion: [] for criterion in Criterion}
    for item in found:
        failed = catalogue_filter.failed_criteria(item, live)
        if not failed:
            kept.append(item)
            for bucket in counted.values():
                bucket.append(item)
        elif len(failed) == 1:
            counted[failed[0]].append(item)
    facets = CatalogueFacets(
        asset_classes=_counts(counted[Criterion.ASSET_CLASS], lambda item: item.asset_class.value),
        markets=_counts(counted[Criterion.MARKET], lambda item: item.market_code),
        sectors=_counts(
            counted[Criterion.SECTOR], lambda item: item.sector.value if item.sector else None
        ),
        currencies=_counts(counted[Criterion.CURRENCY], lambda item: item.currency),
        tradable_now=sum(
            1 for item in counted[Criterion.TRADABLE_NOW] if item.symbol in live.tradable_now
        ),
        day_moves=_counts(counted[Criterion.DAY_MOVE], lambda item: live.moves.get(item.symbol)),
        price_natures=_counts(
            counted[Criterion.PRICE_NATURE], lambda item: live.natures.get(item.symbol)
        ),
    )
    return FilteredCatalogue(kept, facets)


def _plain_text(text: str) -> str:
    """Sans accents ni casse : « Électricité » se range avec le E."""
    decomposed = unicodedata.normalize("NFD", text)
    return "".join(letter for letter in decomposed if not unicodedata.combining(letter)).casefold()


def _sort_value(
    instrument: Instrument, column: SortColumn, live: LiveState
) -> Decimal | str | None:
    figures = live.figures.get(instrument.symbol)
    match column:
        case SortColumn.NAME:
            return _plain_text(instrument.name)
        case SortColumn.LAST_PRICE:
            return None if figures is None else figures.price
        case SortColumn.DAY_CHANGE:
            return None if figures is None else figures.day_change_ratio
        case SortColumn.MARKET:
            return _plain_text(instrument.market_code)
        case SortColumn.SECTOR:
            return None if instrument.sector is None else instrument.sector.value
        case SortColumn.CURRENCY:
            return instrument.currency


def sort_instruments(
    instruments: Sequence[Instrument], sort: CatalogueSort, live: LiveState
) -> list[Instrument]:
    """Le catalogue trié sur une colonne, dans les deux sens (EXT-22). Un instrument sans valeur
    reste à la fin dans les deux sens ; à égalité, chacun garde sa place d'origine."""
    known: list[tuple[Decimal | str, Instrument]] = []
    unknown: list[Instrument] = []
    for instrument in instruments:
        value = _sort_value(instrument, sort.column, live)
        if value is None:
            unknown.append(instrument)
        else:
            known.append((value, instrument))
    known.sort(key=lambda pair: pair[0], reverse=sort.direction is SortDirection.DESC)
    return [instrument for _, instrument in known] + unknown


def page_of(instruments: Sequence[Instrument], page: int, size: int) -> InstrumentPage:
    """La page `page` (à partir de 0) de `size` instruments ; au-delà de la fin, une page vide."""
    if page < 0 or not 1 <= size <= MAX_PAGE_SIZE:
        raise ValueError(f"page ≥ 0 et taille entre 1 et {MAX_PAGE_SIZE} attendues")
    start = page * size
    return InstrumentPage(list(instruments[start : start + size]), page, size, len(instruments))
