"""Filtres, comptes et pages du catalogue (ADR-016 D9)."""

from decimal import Decimal

import pytest

from app.domain.catalogue_filter import (
    MAX_PAGE_SIZE,
    CatalogueFilter,
    FacetCount,
    facets_of,
    page_of,
)
from app.domain.instrument import AssetClass, Instrument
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


def test_filters_combine_and_an_empty_filter_keeps_everything() -> None:
    assert [item.symbol for item in CATALOGUE if CatalogueFilter().accepts(item)] == [
        "JPM",
        "KO",
        "BNP",
        "SOGN-PA",
        "EURUSD",
    ]
    paris_banks = CatalogueFilter(market_code="EURONEXT_PARIS", sector=Sector.FINANCIALS)
    assert [item.symbol for item in CATALOGUE if paris_banks.accepts(item)] == ["BNP", "SOGN-PA"]
    dollars = CatalogueFilter(asset_class=AssetClass.EQUITY, currency="USD")
    assert [item.symbol for item in CATALOGUE if dollars.accepts(item)] == ["JPM", "KO"]


def test_text_search_ignores_accents_and_case() -> None:
    societe = CatalogueFilter(query="societe gen")

    assert [item.symbol for item in CATALOGUE if societe.accepts(item)] == ["SOGN-PA"]
    assert CatalogueFilter(query="   ").accepts(CATALOGUE[0])


def test_facets_count_each_option_most_common_first() -> None:
    facets = facets_of(CATALOGUE)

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


def test_pages_cut_the_list_and_count_everything() -> None:
    second = page_of(CATALOGUE, page=1, size=2)

    assert [item.symbol for item in second.items] == ["BNP", "SOGN-PA"]
    assert (second.page, second.size, second.total_count) == (1, 2, 5)
    assert page_of(CATALOGUE, page=9, size=2).items == []


@pytest.mark.parametrize(("page", "size"), [(-1, 10), (0, 0), (0, MAX_PAGE_SIZE + 1)])
def test_invalid_pages_are_refused(page: int, size: int) -> None:
    with pytest.raises(ValueError, match="page"):
        page_of(CATALOGUE, page, size)
