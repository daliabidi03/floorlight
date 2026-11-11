"""Quelle image pour quel instrument (EXT-65)."""

from dataclasses import replace
from decimal import Decimal

from app.domain.instrument import AssetClass, Instrument
from app.domain.instrument_logo import COMMODITY_ITEMS, LogoKind, LogoTarget, logo_target

KO = Instrument(
    symbol="KO",
    name="Coca-Cola",
    asset_class=AssetClass.EQUITY,
    market_code="NYSE",
    currency="USD",
    tick_size=Decimal("0.01"),
    lot_size=Decimal(1),
    description="",
    attributes={"wikidataItem": "Q3295867"},
)


def test_a_company_gets_its_wikidata_logo_and_without_item_a_monogram() -> None:
    assert logo_target(KO, "US") == LogoTarget("KO", LogoKind.COMPANY_LOGO, "Q3295867")
    assert logo_target(replace(KO, attributes={}), "US") is None


def test_a_pair_shows_the_flag_of_its_base_currency_the_euro_that_of_the_union() -> None:
    pair = replace(KO, symbol="EURUSD", asset_class=AssetClass.FOREX, market_code="FOREX")

    euro = logo_target(replace(pair, attributes={"baseCurrency": "EUR"}), None)
    dinar = logo_target(replace(pair, attributes={"baseCurrency": "TND"}), None)

    assert euro == LogoTarget("EURUSD", LogoKind.FLAG, country_code="EU")
    assert dinar is not None and dinar.country_code == "TN"


def test_an_index_takes_its_market_flag_and_a_bond_its_issuer_flag() -> None:
    index = replace(KO, symbol="SPX", asset_class=AssetClass.INDEX, attributes={})
    bond = replace(
        KO, symbol="UST-2035", asset_class=AssetClass.BOND, attributes={"issuerCountry": "US"}
    )

    assert logo_target(index, "US") == LogoTarget("SPX", LogoKind.FLAG, country_code="US")
    assert logo_target(index, None) is None
    assert logo_target(bond, None) == LogoTarget("UST-2035", LogoKind.FLAG, country_code="US")


def test_each_commodity_has_its_own_item_and_an_unknown_one_a_monogram() -> None:
    gold = replace(KO, symbol="GC", asset_class=AssetClass.COMMODITY, attributes={})

    assert logo_target(gold, "US") == LogoTarget("GC", LogoKind.COMMODITY, "Q897")
    assert logo_target(replace(gold, symbol="XYZ"), "US") is None
    assert len(COMMODITY_ITEMS) == 25
