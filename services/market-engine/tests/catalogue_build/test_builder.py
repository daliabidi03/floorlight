"""Assemblage du catalogue : une société par symbole Yahoo, symboles uniques, cours de départ."""

from decimal import Decimal

from app.domain.sector_taxonomy import Sector
from app.services.catalogue_build.builder import (
    ExistingInstrument,
    assign_symbols,
    merge_companies,
    unlisted_equity_updates,
    yahoo_reference,
)
from app.services.catalogue_build.constituents import Constituent


def constituent(
    index_code: str,
    ticker: str,
    yahoo: str | None,
    market: str,
    name: str = "Société",
) -> Constituent:
    return Constituent(
        index_code=index_code,
        name=name,
        wiki_title=name,
        wiki_language="en",
        local_ticker=ticker,
        yahoo_symbol=yahoo,
        market_code=market,
        sector=Sector.INDUSTRIALS,
        sector_source="test",
    )


def test_a_company_in_several_lists_is_one_instrument_member_of_each_index() -> None:
    lvmh_cac = constituent("CAC40", "MC", "MC.PA", "EURONEXT_PARIS", "LVMH")
    lvmh_stoxx = constituent("SX5E", "MC", "MC.PA", "EURONEXT_PARIS", "LVMH Moët Hennessy")
    boeing = constituent("SPX", "BA", "BA", "NYSE", "Boeing")

    companies = merge_companies(
        {"CAC40": [lvmh_cac], "SX5E": [lvmh_stoxx], "SPX": [boeing]},
        [ExistingInstrument("MC", "MC.PA", "EQUITY")],
    )

    assert [company.key for company in companies] == ["BA", "MC.PA"]
    lvmh = companies[1]
    # Ordre de priorité des listes : l'Euro Stoxx 50 avant le CAC 40
    assert lvmh.memberships == ["SX5E", "CAC40"]
    assert lvmh.first.name == "LVMH Moët Hennessy"
    assert (lvmh.symbol, lvmh.is_existing) == ("MC", True)


def test_a_taken_symbol_gets_the_suffix_of_its_place() -> None:
    companies = merge_companies(
        {
            "SPX": [constituent("SPX", "BA", "BA", "NYSE", "Boeing")],
            "FTSE100": [constituent("FTSE100", "BA.", "BA.L", "LSE", "BAE Systems")],
            "TUNINDEX": [constituent("TUNINDEX", "BT", None, "BVMT", "Banque de Tunisie")],
            "SX5E": [constituent("SX5E", "SAN", "SAN.MC", "BME", "Santander")],
        },
        [],
    )

    assign_symbols(companies, {"SAN", "BT"})

    symbols = {company.first.name: company.symbol for company in companies}
    assert symbols == {
        "Boeing": "BA",
        # « BA. » : le point final tombe, « BA » est pris par Boeing
        "BAE Systems": "BA-L",
        "Santander": "SAN-MC",
        "Banque de Tunisie": "BT-TN",
    }


def chart(currency: str, closes: list[float], volumes: list[int]) -> dict[str, object]:
    stamps = [1_790_000_000 + day * 86_400 for day in range(len(closes))]
    return {
        "chart": {
            "result": [
                {
                    "meta": {"currency": currency, "longName": "Long name plc"},
                    "timestamp": stamps,
                    "indicators": {"quote": [{"close": closes, "volume": volumes}]},
                }
            ]
        }
    }


def test_a_london_chart_in_pence_is_shown_in_pounds() -> None:
    reference = yahoo_reference(chart("GBp", [3_800.0] * 25, [1_000] * 25))

    assert reference is not None
    assert (reference.currency, reference.price_scale) == ("GBP", Decimal("0.01"))
    assert reference.statistics.last_close == 3_800.0
    assert reference.long_name == "Long name plc"


def test_an_empty_or_missing_chart_gives_no_reference() -> None:
    assert yahoo_reference(None) is None
    assert yahoo_reference({"chart": {"result": None}}) is None
    assert yahoo_reference(chart("USD", [], [])) is None


def test_original_equities_outside_every_list_get_a_floorlight_sector() -> None:
    companies = merge_companies({"SPX": [constituent("SPX", "KO", "KO", "NYSE")]}, [])
    existing = [
        ExistingInstrument("KO", "KO", "EQUITY"),
        ExistingInstrument("2330", "2330.TW", "EQUITY"),
        ExistingInstrument("EURUSD", "EURUSD=X", "FOREX"),
    ]

    (tsmc,) = unlisted_equity_updates(existing, companies)

    assert tsmc["symbol"] == "2330"
    assert tsmc["sector"] == "INFORMATION_TECHNOLOGY"
    assert tsmc["indexMemberships"] == []
