from decimal import Decimal

import pytest

from app.domain.instrument import AssetClass, Instrument, is_valid_symbol


def make_instrument(symbol: str = "KO", name: str = "Coca-Cola") -> Instrument:
    return Instrument(
        symbol=symbol,
        name=name,
        asset_class=AssetClass.EQUITY,
        market_code="NYSE",
        currency="USD",
        tick_size=Decimal("0.01"),
        lot_size=Decimal(1),
        description="Action",
    )


@pytest.mark.parametrize("symbol", ["KO", "EURUSD", "UST-2035", "A1"])
def test_internal_symbols_accept_capitals_digits_and_dashes(symbol: str) -> None:
    assert is_valid_symbol(symbol)


@pytest.mark.parametrize("symbol", ["ko", "TTE.PA", "-KO", "CL=F", "A" * 21, "", "KO/"])
def test_any_other_symbol_is_refused(symbol: str) -> None:
    assert not is_valid_symbol(symbol)
    with pytest.raises(ValueError, match="symbole"):
        make_instrument(symbol=symbol)


def test_tick_and_lot_sizes_must_be_positive() -> None:
    with pytest.raises(ValueError, match="pas de cotation"):
        Instrument("KO", "Coca-Cola", AssetClass.EQUITY, "NYSE", "USD", Decimal(0), Decimal(1), "")
    with pytest.raises(ValueError, match="quotité"):
        Instrument(
            "KO", "Coca-Cola", AssetClass.EQUITY, "NYSE", "USD", Decimal("0.01"), Decimal(0), ""
        )


def test_an_index_is_a_benchmark_that_cannot_be_traded() -> None:
    # Indices de référence (étape B) : S&P 500, Euro Stoxx 50, TUNINDEX
    index = Instrument(
        "SPX", "S&P 500", AssetClass.INDEX, "NYSE", "USD", Decimal("0.01"), Decimal(1), "Indice"
    )

    assert not index.is_tradable
    assert make_instrument().is_tradable


@pytest.mark.parametrize(
    "asset_class", [AssetClass.EQUITY, AssetClass.BOND, AssetClass.COMMODITY, AssetClass.FOREX]
)
def test_the_four_asset_classes_of_the_subject_are_tradable(asset_class: AssetClass) -> None:
    instrument = Instrument(
        "X1", "Exemple", asset_class, "NYSE", "USD", Decimal("0.01"), Decimal(1), ""
    )

    assert instrument.is_tradable
