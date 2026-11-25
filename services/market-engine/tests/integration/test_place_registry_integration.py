"""Le registre des places sur une vraie base : les 164 places, importées sans saisie (EXT-24) ;
au public, seulement celles qui ont des données (EXT-66)."""

from collections.abc import Callable
from typing import Any

from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from tests.integration.test_news_unique_links import _migrate

ROUTE = "/api/v1/market/public/place-registry"
ADMIN_ROUTE = "/api/v1/market/admin/place-registry"
# 115 au lot 3, puis une bourse par pays qui n'en avait pas et MIAX (lot 9, ADR-043 D6)
PLACE_COUNT = 164
LOT_9_PLACES = 49
# Places qui ont des données : des instruments s'y négocient au catalogue (EXT-66)
PLACES_WITH_DATA = 62
AuthorizationHeader = Callable[..., dict[str, str]]


def admin_registry(api: TestClient, authorization: AuthorizationHeader) -> dict[str, Any]:
    places: list[dict[str, Any]] = api.get(
        ADMIN_ROUTE, headers=authorization("market_data:manage")
    ).json()
    return {place["mic"]: place for place in places}


def test_every_place_with_data_is_listed_without_an_account(api: TestClient) -> None:
    body = api.get(ROUTE).json()

    # EXT-66 : 102 places sans instrument ni indice suivi ne paraissent plus au public
    assert len(body["places"]) == PLACES_WITH_DATA
    assert {source["code"] for source in body["sources"]} >= {"ISO_MIC_LIST", "WFE_MEMBERS"}
    by_mic = {place["mic"]: place for place in body["places"]}
    paris = by_mic["XPAR"]
    assert (paris["marketCode"], paris["components"]) == ("EURONEXT_PARIS", "IMPORTED")
    assert paris["componentCount"] == 40
    assert paris["sessionState"] is not None


def test_a_place_without_data_stays_in_the_admin_registry_only(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    public = {place["mic"] for place in api.get(ROUTE).json()["places"]}
    registry = admin_registry(api, authorization)

    # Amman : ni instrument au catalogue ni indice suivi (EXT-66)
    assert "XAMM" not in public
    assert api.get(f"{ROUTE}/XAMM").status_code == 404
    assert registry["XAMM"]["hasData"] is False
    assert registry["XAMM"]["marketCode"] is None
    assert registry["XPAR"]["hasData"] is True
    assert len(registry) == PLACE_COUNT
    # Le registre complet est réservé à l'administration
    assert api.get(ADMIN_ROUTE, headers=authorization()).status_code == 403


def test_a_new_place_trades_on_its_own_calendar(api: TestClient) -> None:
    detail = api.get(f"{ROUTE}/XASX").json()

    assert detail["place"]["indexSymbol"] == "AXJO"
    assert detail["market"]["timezone"] == "Australia/Sydney"
    assert detail["market"]["calendarSource"].startswith("exchange_calendars")
    assert detail["market"]["sessions"][0]["opens"] == "MON 10:00"


def test_an_unknown_place_is_refused(api: TestClient) -> None:
    assert api.get(f"{ROUTE}/ZZZZ").status_code == 404


def test_each_country_with_a_stock_exchange_keeps_its_place_in_the_registry(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    places = admin_registry(api, authorization)

    # Sofia : une bourse nationale de l'ISO 10383, hors de la WFE, sans horaires ni indice connus
    sofia = places["XBUL"]
    assert (sofia["countryCode"], sofia["marketCode"], sofia["hasData"]) == ("BG", None, False)
    # MIAX : affilié de la WFE, au registre pour les imports
    assert "MIHI" in places


def test_an_older_base_receives_the_new_places(database_engine: Engine, database_url: str) -> None:
    _migrate(database_url, "0048")
    try:
        with database_engine.connect() as connection:
            count = connection.execute(text("SELECT count(*) FROM place_registry")).scalar_one()
        assert count == PLACE_COUNT - LOT_9_PLACES
    finally:
        _migrate(database_url, "head")
    with database_engine.connect() as connection:
        assert connection.execute(text("SELECT count(*) FROM place_registry")).scalar_one() == (
            PLACE_COUNT
        )


# Villes laissées en anglais par la liste ISO 10383 avant la migration 0055 (EXT-241, V-02)
ENGLISH_CITY_NAMES = {"Lisbon", "Mexico City", "Moscow", "Riyadh", "Singapore", "Vienna", "Warsaw"}


def test_each_place_has_one_french_name_on_every_page(api: TestClient) -> None:
    registry = {place["mic"]: place for place in api.get(ROUTE).json()["places"]}
    markets = {
        place["code"]: place for place in api.get("/api/v1/market/public/places").json()["places"]
    }

    # Le nom de la place, pas celui de son groupe ni de la liste ISO (V-04)
    assert registry["XNYS"]["name"] == markets["NYSE"]["name"] == "New York Stock Exchange"
    assert registry["XTKS"]["name"] == markets["TSE"]["name"] == "Bourse de Tokyo"
    assert registry["XBOG"]["name"] == markets["XBOG"]["name"] == "Bourse de Bogota (nuam)"
    for place in registry.values():
        linked = markets.get(place["marketCode"] or "")
        if linked is not None and place["mic"] != "XBOM":
            assert place["name"] == linked["name"], place["mic"]
        assert place["name"][0].isupper(), place["mic"]
    # Les villes en français, Astana sous son nom depuis 2022 (V-02)
    cities = {place["city"] for place in registry.values()} | {
        place["city"] for place in markets.values() if place["city"] is not None
    }
    assert not cities & (ENGLISH_CITY_NAMES | {"København", "Nur-Sultan"})
    assert registry["AIXK"]["city"] == "Astana"
    assert markets["MISX"]["city"] == "Moscou"
    # L'indice nommé est celui dont les composants sont comptés (V-29)
    assert (registry["XNYS"]["indexName"], registry["XNYS"]["indexSymbol"]) == ("S&P 500", "SPX")
    # Le nom ISO reste cité tel que la liste le publie
    assert registry["XNYS"]["isoName"] == "NEW YORK STOCK EXCHANGE, INC."
