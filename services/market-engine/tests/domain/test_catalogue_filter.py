"""Filtres, comptes et pages du catalogue (ADR-016 D9 ; refonte 2, ADR-022 D10)."""

from decimal import Decimal

import pytest

from app.domain.catalogue_filter import (
    MAX_PAGE_SIZE,
    CatalogueFilter,
    DayMove,
    FacetCount,
    LiveState,
    day_move_of,
    filter_catalogue,
    page_of,
)
from app.domain.instrument import AssetClass, Instrument
from app.domain.price_provenance import PriceNature
from app.domain.sector_taxonomy import Sector


def instrument(
    symbol: str,
    name: str,
    asset_class: AssetClass = AssetClass.EQUITY,
    market: str = "NYSE",
    currency: str = "USD",
    sector: Sector | None = Sector.FINANCIALS,
) -> Instrument:
    return Instrument(
        symbol=symbol,
        name=name,
        asset_class=asset_class,
        market_code=market,
        currency=currency,
        tick_size=Decimal("0.01"),
        lot_size=Decimal(1),
        description="",
        sector=sector,
    )


CATALOGUE = [
    instrument("JPM", "JPMorgan Chase"),
    instrument("KO", "Coca-Cola", sector=Sector.CONSUMER_STAPLES),
    instrument("BNP", "BNP Paribas", market="EURONEXT_PARIS", currency="EUR"),
    instrument("SOGN-PA", "Société Générale", market="EURONEXT_PARIS", currency="EUR"),
    instrument("EURUSD", "EUR/USD", AssetClass.FOREX, "FOREX", sector=None),
]
NOTHING_LIVE = LiveState()
# New York fermée, Paris et les devises ouvertes ; deux hausses, une baisse, KO inchangé
LIVE = LiveState(
    tradable_now=frozenset({"BNP", "SOGN-PA", "EURUSD"}),
    moves={"JPM": DayMove.UP, "BNP": DayMove.UP, "SOGN-PA": DayMove.DOWN},
)


def symbols(catalogue_filter: CatalogueFilter, live: LiveState = NOTHING_LIVE) -> list[str]:
    return [item.symbol for item in filter_catalogue(CATALOGUE, catalogue_filter, live).instruments]


def test_filters_combine_and_an_empty_filter_keeps_everything() -> None:
    assert symbols(CatalogueFilter()) == ["JPM", "KO", "BNP", "SOGN-PA", "EURUSD"]
    paris_banks = CatalogueFilter(market_code="EURONEXT_PARIS", sector=Sector.FINANCIALS)
    assert symbols(paris_banks) == ["BNP", "SOGN-PA"]
    dollars = CatalogueFilter(asset_class=AssetClass.EQUITY, currency="USD")
    assert symbols(dollars) == ["JPM", "KO"]


def test_open_now_and_the_direction_of_the_day_filter_on_the_live_state() -> None:
    assert symbols(CatalogueFilter(is_tradable_now=True), LIVE) == ["BNP", "SOGN-PA", "EURUSD"]
    assert symbols(CatalogueFilter(day_move=DayMove.UP), LIVE) == ["JPM", "BNP"]
    # Combinés : ouverts maintenant ET en hausse
    open_and_up = CatalogueFilter(is_tradable_now=True, day_move=DayMove.UP)
    assert symbols(open_and_up, LIVE) == ["BNP"]
    # Sans cotation publiée, un instrument n'est ni en hausse ni en baisse
    assert symbols(CatalogueFilter(day_move=DayMove.DOWN), NOTHING_LIVE) == []


def test_the_direction_of_a_change_is_up_down_or_none() -> None:
    assert day_move_of(Decimal("0.01")) is DayMove.UP
    assert day_move_of(Decimal("-2.5")) is DayMove.DOWN
    assert day_move_of(Decimal(0)) is None


def test_a_text_search_ranks_the_best_found_first_and_tolerates_accents_and_typos() -> None:
    assert symbols(CatalogueFilter(query="societe gen")) == ["SOGN-PA"]
    # Le symbole exact passe avant un nom qui contient le texte
    assert symbols(CatalogueFilter(query="ko"))[0] == "KO"
    assert symbols(CatalogueFilter(query="Parbas")) == ["BNP"]
    assert symbols(CatalogueFilter(query="   ")) == symbols(CatalogueFilter())


def test_facets_count_each_option_most_common_first() -> None:
    facets = filter_catalogue(CATALOGUE, CatalogueFilter(), LIVE).facets

    assert facets.asset_classes == [FacetCount("EQUITY", 4), FacetCount("FOREX", 1)]
    # Ex aequo : ordre alphabétique
    assert facets.markets == [
        FacetCount("EURONEXT_PARIS", 2),
        FacetCount("NYSE", 2),
        FacetCount("FOREX", 1),
    ]
    # Un instrument sans secteur (la paire de devises) n'est pas compté
    assert facets.sectors == [FacetCount("FINANCIALS", 3), FacetCount("CONSUMER_STAPLES", 1)]
    assert facets.currencies == [FacetCount("USD", 3), FacetCount("EUR", 2)]
    assert facets.tradable_now == 3
    assert facets.day_moves == [FacetCount("UP", 2), FacetCount("DOWN", 1)]


def test_each_option_is_counted_with_the_other_chosen_filters_but_not_its_own() -> None:
    """Paris choisie : les autres places gardent leur compte (on change de place sans tout
    effacer), tandis que les classes, secteurs, devises et sens ne comptent que Paris."""
    paris = CatalogueFilter(market_code="EURONEXT_PARIS")

    facets = filter_catalogue(CATALOGUE, paris, LIVE).facets

    assert facets.markets == [
        FacetCount("EURONEXT_PARIS", 2),
        FacetCount("NYSE", 2),
        FacetCount("FOREX", 1),
    ]
    assert facets.asset_classes == [FacetCount("EQUITY", 2)]
    assert facets.currencies == [FacetCount("EUR", 2)]
    assert facets.tradable_now == 2
    assert facets.day_moves == [FacetCount("DOWN", 1), FacetCount("UP", 1)]


def test_the_counts_follow_the_text_searched() -> None:
    facets = filter_catalogue(CATALOGUE, CatalogueFilter(query="coca"), LIVE).facets

    assert facets.asset_classes == [FacetCount("EQUITY", 1)]
    assert facets.day_moves == []


def test_pages_cut_the_list_and_count_everything() -> None:
    second = page_of(CATALOGUE, page=1, size=2)

    assert [item.symbol for item in second.items] == ["BNP", "SOGN-PA"]
    assert (second.page, second.size, second.total_count) == (1, 2, 5)
    assert page_of(CATALOGUE, page=9, size=2).items == []


@pytest.mark.parametrize(("page", "size"), [(-1, 10), (0, 0), (0, MAX_PAGE_SIZE + 1)])
def test_invalid_pages_are_refused(page: int, size: int) -> None:
    with pytest.raises(ValueError, match="page"):
        page_of(CATALOGUE, page, size)


# EXT-60 : JPM et KO différés, BNP simulé, EUR/USD officiel ; SOGN-PA sans cotation publiée
NATURES = LiveState(
    natures={
        "JPM": PriceNature.DELAYED,
        "KO": PriceNature.DELAYED,
        "BNP": PriceNature.SIMULATED,
        "EURUSD": PriceNature.OFFICIAL,
    }
)


def test_the_nature_of_the_value_filters_and_is_counted_with_the_other_filters() -> None:
    assert symbols(CatalogueFilter(price_nature=PriceNature.DELAYED), NATURES) == ["JPM", "KO"]
    assert symbols(CatalogueFilter(price_nature=PriceNature.SIMULATED), NATURES) == ["BNP"]
    # Sans cotation publiée, un instrument n'a pas de nature : aucune option ne le retient
    assert "SOGN-PA" not in symbols(CatalogueFilter(price_nature=PriceNature.SIMULATED), NATURES)

    paris = CatalogueFilter(market_code="EURONEXT_PARIS", price_nature=PriceNature.SIMULATED)
    facets = filter_catalogue(CATALOGUE, paris, NATURES).facets
    # Les options de la nature, comptées sur Paris seulement : BNP simulé (SOGN-PA sans cours)
    assert facets.price_natures == [FacetCount("SIMULATED", 1)]


def test_the_real_share_counts_official_delayed_and_computed_values() -> None:
    # 3 réelles (JPM, KO, EUR/USD) sur 5, compté à la main ; SOGN-PA sans cours n'est pas réel
    assert NATURES.real_share(CATALOGUE) == 0.6
    assert NOTHING_LIVE.real_share(CATALOGUE) == 0.0
    assert NATURES.real_share([]) == 0.0
