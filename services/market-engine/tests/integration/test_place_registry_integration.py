"""Le registre des places sur une vraie base : les 164 places, importées sans saisie (EXT-24)."""

from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from tests.integration.test_news_unique_links import _migrate

ROUTE = "/api/v1/market/public/place-registry"
# 115 au lot 3, puis une bourse par pays qui n'en avait pas et MIAX (lot 9, ADR-043 D6)
PLACE_COUNT = 164
LOT_9_PLACES = 49


def test_every_place_is_listed_without_an_account(api: TestClient) -> None:
    body = api.get(ROUTE).json()

    assert len(body["places"]) == PLACE_COUNT
    assert {source["code"] for source in body["sources"]} >= {"ISO_MIC_LIST", "WFE_MEMBERS"}
    by_mic = {place["mic"]: place for place in body["places"]}
    paris = by_mic["XPAR"]
    assert (paris["marketCode"], paris["components"]) == ("EURONEXT_PARIS", "IMPORTED")
    assert paris["componentCount"] == 40
    assert paris["sessionState"] is not None


def test_a_place_without_hours_says_its_state_is_unknown(api: TestClient) -> None:
    places = {place["mic"]: place for place in api.get(ROUTE).json()["places"]}

    amman = places["XAMM"]
    assert amman["marketCode"] is None
    assert amman["sessionState"] is None
    assert amman["indexName"] == "ASE General"
    assert amman["indexSymbol"] is None
    assert amman["components"] == "NO_FREE_LIST"


def test_a_new_place_trades_on_its_own_calendar(api: TestClient) -> None:
    detail = api.get(f"{ROUTE}/XASX").json()

    assert detail["place"]["indexSymbol"] == "AXJO"
    assert detail["market"]["timezone"] == "Australia/Sydney"
    assert detail["market"]["calendarSource"].startswith("exchange_calendars")
    assert detail["market"]["sessions"][0]["opens"] == "MON 10:00"


def test_an_unknown_place_is_refused(api: TestClient) -> None:
    assert api.get(f"{ROUTE}/ZZZZ").status_code == 404


def test_each_country_with_a_stock_exchange_has_its_place(api: TestClient) -> None:
    places = {place["mic"]: place for place in api.get(ROUTE).json()["places"]}

    # Sofia : une bourse nationale de l'ISO 10383, hors de la WFE, sans horaires ni indice connus
    sofia = places["XBUL"]
    assert (sofia["countryCode"], sofia["isWfeMember"], sofia["marketCode"]) == ("BG", False, None)
    assert sofia["sessionState"] is None
    assert sofia["indexName"] is None
    # MIAX : affilié de la WFE qui tient des marchés, par sa société de tête
    assert places["MIHI"]["isWfeMember"] is True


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
