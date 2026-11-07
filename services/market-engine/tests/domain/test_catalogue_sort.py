"""Le tri du catalogue, sur tout le catalogue et dans les deux sens (EXT-22)."""

from decimal import Decimal

import pytest

from app.domain.catalogue_filter import (
    CatalogueSort,
    LiveState,
    QuoteFigures,
    SortColumn,
    SortDirection,
    sort_instruments,
)
from app.domain.instrument import AssetClass, Instrument
from app.domain.sector_taxonomy import Sector


def instrument(
    symbol: str,
    name: str,
    market: str = "NYSE",
    currency: str = "USD",
    sector: Sector | None = Sector.FINANCIALS,
) -> Instrument:
    return Instrument(
        symbol=symbol,
        name=name,
        asset_class=AssetClass.EQUITY,
        market_code=market,
        currency=currency,
        tick_size=Decimal("0.01"),
        lot_size=Decimal(1),
        description="",
        sector=sector,
    )


CATALOGUE = [
    instrument("KO", "Coca-Cola", currency="USD", sector=Sector.CONSUMER_STAPLES),
    instrument("EDF", "Électricité de France", "EURONEXT_PARIS", "EUR", Sector.UTILITIES),
    instrument("AIR", "Airbus", "EURONEXT_PARIS", "EUR", Sector.INDUSTRIALS),
    instrument("TUN", "Sans cotation", "BVMT", "TND", None),
]
LIVE = LiveState(
    figures={
        "KO": QuoteFigures(Decimal("90"), Decimal("100")),  # -10 %
        "EDF": QuoteFigures(Decimal("12"), Decimal("10")),  # +20 %
        "AIR": QuoteFigures(Decimal("150"), Decimal("150")),  # 0 %
    }
)


def symbols(column: SortColumn, direction: SortDirection = SortDirection.ASC) -> list[str]:
    return [
        item.symbol for item in sort_instruments(CATALOGUE, CatalogueSort(column, direction), LIVE)
    ]


def test_the_last_price_sorts_both_ways() -> None:
    assert symbols(SortColumn.LAST_PRICE) == ["EDF", "KO", "AIR", "TUN"]
    assert symbols(SortColumn.LAST_PRICE, SortDirection.DESC) == ["AIR", "KO", "EDF", "TUN"]


def test_the_day_change_sorts_on_the_ratio_shown_on_screen() -> None:
    assert symbols(SortColumn.DAY_CHANGE) == ["KO", "AIR", "EDF", "TUN"]
    assert symbols(SortColumn.DAY_CHANGE, SortDirection.DESC) == ["EDF", "AIR", "KO", "TUN"]


@pytest.mark.parametrize("direction", list(SortDirection))
def test_an_instrument_without_a_quote_stays_last_both_ways(direction: SortDirection) -> None:
    assert symbols(SortColumn.LAST_PRICE, direction)[-1] == "TUN"


def test_a_name_with_an_accent_sorts_with_its_letter() -> None:
    assert symbols(SortColumn.NAME) == ["AIR", "KO", "EDF", "TUN"]


def test_text_columns_sort_and_an_empty_sector_stays_last() -> None:
    assert symbols(SortColumn.CURRENCY) == ["EDF", "AIR", "TUN", "KO"]
    assert symbols(SortColumn.MARKET) == ["TUN", "EDF", "AIR", "KO"]
    assert symbols(SortColumn.SECTOR)[-1] == "TUN"


def test_equal_values_keep_their_catalogue_order() -> None:
    assert symbols(SortColumn.CURRENCY, SortDirection.DESC)[:3] == ["KO", "TUN", "EDF"]


def test_no_previous_close_means_no_day_change() -> None:
    live = LiveState(figures={"KO": QuoteFigures(Decimal("90"), Decimal("0"))})
    assert QuoteFigures(Decimal("90"), Decimal("0")).day_change_ratio is None
    sort = CatalogueSort(SortColumn.DAY_CHANGE)
    assert sort_instruments(CATALOGUE[:1], sort, live) == CATALOGUE[:1]


def test_a_hand_computed_ratio() -> None:
    """(12 / 10) - 1 = 0,20 : la même variation que la liste affiche."""
    assert QuoteFigures(Decimal("12"), Decimal("10")).day_change_ratio == Decimal("0.2")
