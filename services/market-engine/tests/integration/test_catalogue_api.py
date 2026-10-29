"""Catalogue sur une vraie base : migrations, routes, contrôle des permissions, erreurs."""

from collections import Counter
from collections.abc import Callable

from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

AuthorizationHeader = Callable[..., dict[str, str]]


MARKET_CODES = [
    "NYSE",
    "NASDAQ",
    "EURONEXT_PARIS",
    "EURONEXT_AMSTERDAM",
    "XETRA",
    "SIX",
    "TSE",
    "HKEX",
    "TWSE",
    "KRX",
    "NSE",
    "SAO_PAULO",
    "BVMT",
    "CME_GLOBEX",
    "CBOT_GRAINS",
    "ICE_US_COFFEE",
    "ICE_US_SUGAR",
    "FOREX",
    "BONDS_US",
    "BONDS_EUR",
    "BONDS_TND",
]


def test_the_markets_are_listed_with_their_state_now(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    response = api.get("/api/v1/market/markets", headers=authorization())

    assert response.status_code == 200
    markets = {market["code"]: market for market in response.json()}
    assert list(markets) == MARKET_CODES
    # Mardi 27/10/2026 14:00 UTC : 10:00 à New York, 15:00 à Paris, 23:00 à Tokyo, 16:00 à Tunis
    assert markets["NYSE"]["sessionState"] == "OPEN"
    assert markets["EURONEXT_PARIS"]["sessionState"] == "OPEN"
    assert markets["TSE"]["sessionState"] == "CLOSED"
    assert markets["BVMT"]["sessionState"] == "CLOSED"
    nyse = markets["NYSE"]
    assert nyse["timezone"] == "America/New_York"
    assert nyse["nextChangeAt"] == "2026-10-27T20:00:00Z"
    assert nyse["nextSessionState"] == "CLOSED"
    assert nyse["sessions"][0] == {
        "opens": "MON 09:30",
        "closes": "MON 16:00",
        "preOpenMinutes": 180,
    }


def test_tokyo_has_a_lunch_break(api: TestClient, authorization: AuthorizationHeader) -> None:
    markets = api.get("/api/v1/market/markets", headers=authorization()).json()
    tokyo = next(market for market in markets if market["code"] == "TSE")

    assert [
        (s["opens"], s["closes"]) for s in tokyo["sessions"] if s["opens"].startswith("MON")
    ] == [
        ("MON 09:00", "MON 11:30"),
        ("MON 12:30", "MON 15:30"),
    ]
    # Mercredi 28/10 à 09:00 à Tokyo (00:00 UTC) : prochaine ouverture, après la pré-ouverture
    assert tokyo["nextChangeAt"] == "2026-10-27T23:00:00Z"
    assert tokyo["nextSessionState"] == "PRE_OPEN"


def test_holidays_and_early_closes_of_the_next_60_days_are_announced_with_their_source(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    markets = api.get("/api/v1/market/markets", headers=authorization()).json()
    nyse = next(market for market in markets if market["code"] == "NYSE")
    forex = next(market for market in markets if market["code"] == "FOREX")
    tunis = next(market for market in markets if market["code"] == "BVMT")

    # Thanksgiving, lendemain écourté (13:00 à New York = 18:00 UTC), veille de Noël, Noël
    assert nyse["upcomingCalendarDays"] == [
        {"day": "2026-11-26", "isClosed": True, "closesAt": None},
        {"day": "2026-11-27", "isClosed": False, "closesAt": "2026-11-27T18:00:00Z"},
        {"day": "2026-12-24", "isClosed": False, "closesAt": "2026-12-24T18:00:00Z"},
        {"day": "2026-12-25", "isClosed": True, "closesAt": None},
    ]
    assert nyse["calendarSource"].startswith("exchange_calendars")
    assert nyse["calendarUntil"] == "2027-12-31"
    # Fête de la Révolution, jeudi 17/12/2026, publiée par la Bourse de Tunis
    assert tunis["upcomingCalendarDays"] == [
        {"day": "2026-12-17", "isClosed": True, "closesAt": None}
    ]
    assert tunis["calendarSource"].startswith("Bourse de Tunis")
    assert tunis["scheduleNote"].startswith("Horaires d'hiver")
    assert nyse["scheduleNote"] is None
    assert forex["upcomingCalendarDays"] == []
    assert forex["calendarSource"] is None


def test_the_catalogue_covers_every_asset_class_on_several_markets(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    instruments = api.get("/api/v1/market/instruments", headers=authorization()).json()

    per_class = Counter(instrument["assetClass"] for instrument in instruments)
    assert per_class == {"EQUITY": 27, "BOND": 8, "COMMODITY": 10, "FOREX": 14, "INDEX": 3}
    assert {instrument["marketCode"] for instrument in instruments} == set(MARKET_CODES)
    symbols = {instrument["symbol"] for instrument in instruments}
    assert {"USDTND", "EURTND", "TN-2033", "TUNINDEX", "SPX", "SX5E"} <= symbols
    coca_cola = next(instrument for instrument in instruments if instrument["symbol"] == "KO")
    assert coca_cola == {
        "symbol": "KO",
        "name": "Coca-Cola",
        "assetClass": "EQUITY",
        "marketCode": "NYSE",
        "currency": "USD",
        "tickSize": "0.01",
        "lotSize": "1",
        "isTradable": True,
        # Yahoo ne publie pas le délai du NYSE : l'écran affichera l'heure de la cotation
        "quoteProvider": "YAHOO_FINANCE",
        "quoteDelayMinutes": None,
    }


def test_equities_are_spread_across_regions_and_sectors(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    equities = api.get(
        "/api/v1/market/instruments", params={"assetClass": "EQUITY"}, headers=authorization()
    ).json()
    currencies = Counter(equity["currency"] for equity in equities)
    sectors = {
        api.get(f"/api/v1/market/instruments/{equity['symbol']}", headers=authorization()).json()[
            "equity"
        ]["sector"]
        for equity in equities
    }

    assert currencies == {
        "USD": 9,
        "EUR": 7,
        "CHF": 1,
        "JPY": 2,
        "HKD": 2,
        "TWD": 1,
        "KRW": 1,
        "INR": 2,
        "BRL": 2,
    }
    assert len(sectors) >= 10


def test_each_instrument_says_who_quotes_it_and_with_what_delay(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    instruments = api.get("/api/v1/market/instruments", headers=authorization()).json()
    routes = {i["symbol"]: (i["quoteProvider"], i["quoteDelayMinutes"]) for i in instruments}

    assert routes["AAPL"] == ("YAHOO_FINANCE", 0)  # Nasdaq : temps réel
    assert routes["AIR"] == ("YAHOO_FINANCE", 15)  # Euronext Paris
    assert routes["NESN"] == ("YAHOO_FINANCE", 30)  # SIX
    assert routes["7203"] == ("YAHOO_FINANCE", 20)  # Tokyo
    assert routes["ZW"] == ("YAHOO_FINANCE", 10)  # CBOT
    assert routes["CL"] == ("YAHOO_FINANCE", 30)  # NYMEX
    assert routes["EURUSD"] == ("YAHOO_FINANCE", 0)  # devises : temps réel
    assert routes["SPX"] == ("YAHOO_FINANCE", 0)  # indices S&P : temps réel
    assert routes["SX5E"] == ("YAHOO_FINANCE", None)  # STOXX : délai non publié
    assert routes["USDTND"] == ("BCT", None)  # cours officiel du jour
    assert routes["EURTND"] == ("BCT", None)
    # Obligations : prix calculés sur leur courbe officielle (étape 3), sauf le BTA tunisien
    assert routes["UST-2035"] == ("OFFICIAL_CURVE", None)
    assert routes["BUND-2035"] == ("OFFICIAL_CURVE", None)
    # Sans fournisseur : toujours simulés
    assert routes["TN-2033"] == (None, None)
    assert routes["TUNINDEX"] == (None, None)


def test_an_index_is_followed_but_not_tradable(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    indices = api.get(
        "/api/v1/market/instruments", params={"assetClass": "INDEX"}, headers=authorization()
    ).json()
    tunindex = api.get("/api/v1/market/instruments/TUNINDEX", headers=authorization()).json()

    assert [(index["symbol"], index["currency"]) for index in indices] == [
        ("SPX", "USD"),
        ("SX5E", "EUR"),
        ("TUNINDEX", "TND"),
    ]
    assert {index["isTradable"] for index in indices} == {False}
    assert tunindex["market"]["code"] == "BVMT"
    assert tunindex["referencePrice"] == {
        "value": "18703.05",
        "asOf": "2026-10-02",
        "source": (
            "Clôture du 02/10/2026 (Tunisie Valeurs, citée par AllAfrica le 03/10/2026) ; "
            "aucune source libre de cotations"
        ),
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
        "UST-2031",
        "UST-2035",
        "UST-2055",
        "BUND-2035",
        "OAT-2036",
        "BTP-2036",
        "TN-2033",
    ]
    assert [instrument["symbol"] for instrument in found] == ["CL", "BZ"]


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
        # Chaque instrument a au moins un lien officiel, ou la raison de son absence (étape 3e)
        body = sheet.json()
        assert body["officialLinks"] or body["noOfficialLinkReason"], instrument["symbol"]


def test_a_sheet_gives_its_official_links_with_their_last_check(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    coca_cola = api.get("/api/v1/market/instruments/KO", headers=authorization()).json()
    oil = api.get("/api/v1/market/instruments/CL", headers=authorization()).json()
    bta = api.get("/api/v1/market/instruments/TN-2033", headers=authorization()).json()

    assert coca_cola["officialLinks"] == [
        {
            "kind": "ISSUER",
            "label": "Relations investisseurs",
            "url": "https://investors.coca-colacompany.com/",
            "outcome": "REACHABLE",
            "checkedAt": "2026-10-29T19:11:40Z",
        },
        {
            "kind": "MARKET",
            "label": "New York Stock Exchange",
            "url": "https://www.nyse.com/",
            "outcome": "REACHABLE",
            "checkedAt": "2026-10-29T19:11:40Z",
        },
    ]
    # Le site de CME Group refuse les robots : lien donné, non vérifié automatiquement
    assert [link["outcome"] for link in oil["officialLinks"]] == ["BOT_PROTECTED", "BOT_PROTECTED"]
    assert bta["officialLinks"] == []
    assert "certificat" in bta["noOfficialLinkReason"]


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
        "message": "Valeur inconnue (attendu : 'EQUITY', 'BOND', 'COMMODITY', 'FOREX' ou 'INDEX').",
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


# Lieux de la carte des places (EXT-11), relevés dans Natural Earth v5.1.2 (migration 0018)
PLACED_CITIES = {
    "NYSE": ("New York", 40.7519, -73.982),
    "EURONEXT_PARIS": ("Paris", 48.8686, 2.3314),
    "TSE": ("Tokyo", 35.687, 139.7495),
    "SAO_PAULO": ("São Paulo", -23.5567, -46.627),
    "BVMT": ("Tunis", 36.8028, 10.1797),
}
OVER_THE_COUNTER = {"FOREX", "BONDS_US", "BONDS_EUR"}


def test_each_place_has_its_city_and_reference_instrument(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    markets = {
        market["code"]: market
        for market in api.get("/api/v1/market/markets", headers=authorization()).json()
    }

    for code, (city, latitude, longitude) in PLACED_CITIES.items():
        assert (markets[code]["city"], markets[code]["latitude"], markets[code]["longitude"]) == (
            city,
            latitude,
            longitude,
        )
    # Un marché de gré à gré n'a pas de lieu unique, mais il a son instrument repère
    for code in OVER_THE_COUNTER:
        assert markets[code]["city"] is None
        assert markets[code]["latitude"] is None
        assert markets[code]["referenceSymbol"] is not None
    assert markets["NYSE"]["referenceSymbol"] == "SPX"
    assert markets["BVMT"]["referenceSymbol"] == "TUNINDEX"
    assert all(market["referenceSymbol"] is not None for market in markets.values())


def test_the_places_of_the_home_map_are_public_and_carry_no_price(api: TestClient) -> None:
    response = api.get("/api/v1/market/public/places")

    assert response.status_code == 200
    body = response.json()
    assert [place["code"] for place in body["places"]] == MARKET_CODES
    nyse = body["places"][0]
    assert set(nyse) == {
        "code",
        "name",
        "city",
        "latitude",
        "longitude",
        "timezone",
        "sessionState",
        "nextChangeAt",
        "nextSessionState",
        "referenceSymbol",
        "referenceName",
    }
    assert nyse["city"] == "New York"
    assert (nyse["referenceSymbol"], nyse["referenceName"]) == ("SPX", "S&P 500")
    assert nyse["sessionState"] in {"PRE_OPEN", "OPEN", "CLOSED"}
    assert body["locationSource"]["code"] == "NATURAL_EARTH"
    assert "Domaine public" in body["locationSource"]["licence"]


def test_an_archived_reference_instrument_is_not_given_on_the_public_map(
    api: TestClient, database_engine: Engine
) -> None:
    with database_engine.begin() as connection:
        connection.execute(
            text("UPDATE instruments SET is_active = false WHERE symbol = 'TUNINDEX'")
        )
    try:
        places = api.get("/api/v1/market/public/places").json()["places"]
    finally:
        with database_engine.begin() as connection:
            connection.execute(
                text("UPDATE instruments SET is_active = true WHERE symbol = 'TUNINDEX'")
            )

    tunis = next(place for place in places if place["code"] == "BVMT")
    assert (tunis["referenceSymbol"], tunis["referenceName"]) == (None, None)


def test_the_session_summary_counts_open_places_and_instruments_tradable_now(
    api: TestClient, authorization: AuthorizationHeader, database_engine: Engine
) -> None:
    response = api.get("/api/v1/market/session-summary", headers=authorization())

    assert response.status_code == 200
    body = response.json()
    with database_engine.connect() as connection:
        tradable = connection.execute(
            text("SELECT count(*) FROM instruments WHERE is_active AND asset_class <> 'INDEX'")
        ).scalar_one()
    assert body["totalPlaces"] == len(MARKET_CODES)
    assert body["tradableTotal"] == tradable
    # Mardi 14:00 UTC : des places ouvertes, d'autres non (Tokyo) ; un indice ne compte jamais
    assert 0 < body["openPlaces"] < body["totalPlaces"]
    if body["isScheduleEnforced"]:
        assert 0 < body["tradableNow"] < body["tradableTotal"]
    else:
        assert body["tradableNow"] == body["tradableTotal"]
