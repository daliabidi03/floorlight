"""D'où viennent les chiffres de la page d'accueil : des sites officiels, jamais de Floorlight."""

from datetime import UTC, date, datetime
from decimal import Decimal

from app.domain.instrument import AssetClass, Instrument
from app.services.data_source_repository import DataSource
from app.services.official_links import MARKET_SITES
from app.services.public_provenance import (
    catalogue_built_at,
    class_origins,
    place_origin,
)

CHECKED_AT = datetime(2026, 11, 5, 9, 30, tzinfo=UTC)


def instrument(symbol: str, asset_class: AssetClass, market: str) -> Instrument:
    return Instrument(
        symbol=symbol,
        name=symbol,
        asset_class=asset_class,
        market_code=market,
        currency="USD",
        tick_size=Decimal("0.01"),
        lot_size=Decimal(1),
        description="",
        attributes={},
    )


def test_a_place_cites_its_own_website_its_calendar_and_the_last_reading() -> None:
    site = MARKET_SITES["BVMT"]

    origin = place_origin("BVMT", {site.url: CHECKED_AT})

    assert origin is not None
    assert (origin.name, origin.url) == ("Bourse de Tunis", "https://tunis-stockexchange.com/")
    assert origin.data_date == date(2026, 10, 28)
    assert origin.retrieved_at == CHECKED_AT


def test_a_place_added_later_has_the_day_of_its_own_calendar() -> None:
    origin = place_origin("LSE", {})

    assert origin is not None
    assert origin.data_date == date(2026, 10, 30)
    assert origin.retrieved_at is None


def test_an_over_the_counter_market_has_no_place_to_cite() -> None:
    assert place_origin("FOREX", {}) is None


def test_equities_cite_each_official_site_once() -> None:
    origins = class_origins(
        AssetClass.EQUITY,
        [
            instrument("KO", AssetClass.EQUITY, "NYSE"),
            instrument("IBM", AssetClass.EQUITY, "NYSE"),
            instrument("CL", AssetClass.COMMODITY, "CME_GLOBEX"),
        ],
        {},
    )

    assert [origin.url for origin in origins] == ["https://www.nyse.com/"]
    # Un compte date de la construction du catalogue : jamais récupéré avant sa propre donnée
    assert origins[0].data_date == catalogue_built_at().date()
    assert origins[0].retrieved_at == catalogue_built_at()


def test_bonds_cite_the_official_curves_with_their_reading() -> None:
    treasury = DataSource(
        code="US_TREASURY",
        name="Trésor des États-Unis",
        kind="DATASET",
        url="https://home.treasury.gov/",
        licence="Domaine public",
        retrieved_at=CHECKED_AT,
    )

    origins = class_origins(AssetClass.BOND, [], {"US_TREASURY": treasury})

    assert [(origin.name, origin.data_date) for origin in origins] == [
        ("Trésor des États-Unis", CHECKED_AT.date())
    ]


def test_every_place_site_is_an_outside_https_address() -> None:
    for site in MARKET_SITES.values():
        assert site.url.startswith("https://"), site.url
        assert "floorlight" not in site.url, site.url


def test_currencies_cite_their_central_banks() -> None:
    origins = class_origins(AssetClass.FOREX, [], {})

    assert "https://www.ecb.europa.eu/" in {origin.url for origin in origins}
    assert all(origin.url.startswith("https://") for origin in origins)
