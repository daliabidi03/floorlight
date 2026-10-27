"""Catalogue sur une vraie base : migrations, routes, contrôle des permissions, erreurs."""

from collections import Counter
from collections.abc import Callable

from fastapi.testclient import TestClient

AuthorizationHeader = Callable[..., dict[str, str]]


def test_the_six_markets_are_listed_with_their_state_now(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    response = api.get("/api/v1/market/markets", headers=authorization())

    assert response.status_code == 200
    markets = {market["code"]: market for market in response.json()}
    assert list(markets) == [
        "NYSE",
        "EURONEXT_PARIS",
        "CME_GLOBEX",
        "FOREX",
        "BONDS_US",
        "BONDS_EUR",
    ]
    # Mardi 27/10/2026 14:00 UTC : 10:00 à New York, 15:00 à Paris, 09:00 à Chicago.
    assert {market["sessionState"] for market in markets.values()} == {"OPEN"}
    nyse = markets["NYSE"]
    assert nyse["timezone"] == "America/New_York"
    assert nyse["nextChangeAt"] == "2026-10-27T20:00:00Z"
    assert nyse["nextSessionState"] == "CLOSED"
    assert nyse["sessions"][0] == {
        "opens": "MON 09:30",
        "closes": "MON 16:00",
        "preOpenMinutes": 180,
    }


def test_at_least_five_instruments_per_asset_class_on_several_markets(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    instruments = api.get("/api/v1/market/instruments", headers=authorization()).json()

    per_class = Counter(instrument["assetClass"] for instrument in instruments)
    assert per_class == {"EQUITY": 6, "BOND": 5, "COMMODITY": 5, "FOREX": 5}
    assert len({instrument["marketCode"] for instrument in instruments}) == 6
    coca_cola = next(instrument for instrument in instruments if instrument["symbol"] == "KO")
    assert coca_cola == {
        "symbol": "KO",
        "name": "Coca-Cola",
        "assetClass": "EQUITY",
        "marketCode": "NYSE",
        "currency": "USD",
        "tickSize": "0.01",
        "lotSize": "1",
    }


def test_instruments_can_be_filtered_by_asset_class_and_searched(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    bonds = api.get(
        "/api/v1/market/instruments", params={"assetClass": "BOND"}, headers=authorization()
    ).json()
    found = api.get(
        "/api/v1/market/instruments", params={"query": "pétrole"}, headers=authorization()
    ).json()

    assert [bond["symbol"] for bond in bonds] == [
        "UST-2028",
        "UST-2035",
        "UST-2055",
        "OAT-2036",
        "BUND-2035",
    ]
    assert [instrument["symbol"] for instrument in found] == ["CL"]


def test_every_instrument_has_a_complete_sheet(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    instruments = api.get("/api/v1/market/instruments", headers=authorization()).json()

    for instrument in instruments:
        sheet = api.get(
            f"/api/v1/market/instruments/{instrument['symbol']}", headers=authorization()
        )
        assert sheet.status_code == 200, instrument["symbol"]
        assert sheet.json()["market"]["code"] == instrument["marketCode"]


def test_a_bond_sheet_gives_its_coupon_and_maturity(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    sheet = api.get("/api/v1/market/instruments/UST-2035", headers=authorization()).json()

    assert sheet["bond"] == {
        "issuer": "Trésor des États-Unis",
        "couponRate": "0.0425",
        "maturityDate": "2035-11-15",
        "couponFrequency": 2,
        "faceValue": "100",
        "creditSpreadBps": 0,
        "isRepresentativeIssue": True,
    }
    assert sheet["equity"] is None
    assert sheet["currencyPair"] is None
    assert sheet["commodity"] is None


def test_a_currency_pair_sheet_names_both_currencies(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    sheet = api.get("/api/v1/market/instruments/USDJPY", headers=authorization()).json()

    assert sheet["currencyPair"] == {"baseCurrency": "USD", "quoteCurrency": "JPY"}
    assert sheet["currency"] == "JPY"
    assert sheet["tickSize"] == "0.001"


def test_an_unknown_symbol_is_a_404_problem(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    response = api.get("/api/v1/market/instruments/ZZZ", headers=authorization())

    assert response.status_code == 404
    assert response.headers["content-type"] == "application/problem+json"
    assert response.json()["code"] == "INSTRUMENT_NOT_FOUND"


def test_malformed_parameters_are_a_400_problem_naming_the_field(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    wrong_class = api.get(
        "/api/v1/market/instruments", params={"assetClass": "CRYPTO"}, headers=authorization()
    )
    wrong_symbol = api.get("/api/v1/market/instruments/ko.pa", headers=authorization())

    assert wrong_class.status_code == 400
    assert wrong_class.json()["code"] == "VALIDATION_FAILED"
    assert wrong_class.json()["errors"][0] == {
        "field": "assetClass",
        "message": "Valeur inconnue (attendu : 'EQUITY', 'BOND', 'COMMODITY' ou 'FOREX').",
    }
    assert wrong_symbol.status_code == 400
    assert wrong_symbol.json()["errors"][0]["field"] == "symbol"


def test_reading_the_catalogue_requires_the_market_read_permission(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    without_permission = authorization("academy:learn")

    for path in ("/markets", "/instruments", "/instruments/KO"):
        response = api.get(f"/api/v1/market{path}", headers=without_permission)
        assert response.status_code == 403, path
        assert response.json()["code"] == "FORBIDDEN"
