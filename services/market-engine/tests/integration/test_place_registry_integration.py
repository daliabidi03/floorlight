"""Le registre des places sur une vraie base : les 115 places, importées sans saisie (EXT-24)."""

from fastapi.testclient import TestClient

ROUTE = "/api/v1/market/public/place-registry"


def test_every_place_is_listed_without_an_account(api: TestClient) -> None:
    body = api.get(ROUTE).json()

    assert len(body["places"]) == 115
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
