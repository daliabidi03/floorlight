"""Catalogue sur une vraie base : migrations, routes, contrôle des permissions, erreurs."""

import json
from collections import Counter
from collections.abc import Callable
from decimal import Decimal
from typing import Any

import pytest
from fastapi.testclient import TestClient
from redis import Redis
from sqlalchemy import Engine, text

from app.domain.quote import DataSource, Quote, SessionStatistics
from app.services.catalogue_repository import CatalogueRepository
from app.services.quote_channels import latest_quote_key
from tests.integration.catalogue_facts import (
    CATALOGUE_SIZE,
    COUNT_BY_CLASS,
    MARKET_CODES,
    MARKETS_WITH_INSTRUMENTS,
    WORLD_PLACE_CODES,
    WORLD_PLACES_WITH_INDEX,
)
from tests.integration.conftest import FIXED_NOW

AuthorizationHeader = Callable[..., dict[str, str]]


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


def test_the_whole_catalogue_kept_between_calls_matches_each_class_read_fresh(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    # Le catalogue entier est servi depuis sa réponse gardée (ADR-016 D11) ; chaque classe est
    # relue et sérialisée par FastAPI : les deux écritures doivent donner les mêmes instruments
    first = api.get("/api/v1/market/instruments", headers=authorization())
    second = api.get("/api/v1/market/instruments", headers=authorization())
    by_class = [
        item
        for asset_class in ("EQUITY", "BOND", "COMMODITY", "FOREX", "INDEX")
        for item in api.get(
            "/api/v1/market/instruments",
            params={"assetClass": asset_class},
            headers=authorization(),
        ).json()
    ]

    assert first.headers["content-type"] == "application/json"
    assert first.content == second.content
    assert sorted(first.json(), key=lambda item: item["symbol"]) == sorted(
        by_class, key=lambda item: item["symbol"]
    )


def test_the_featured_catalogue_holds_exactly_the_featured_instruments_of_the_whole_one(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    # Le bandeau des cotations lit le catalogue d'origine seul, pas les 1 105 instruments (EXT-129)
    whole = api.get("/api/v1/market/instruments", headers=authorization()).json()
    featured = api.get(
        "/api/v1/market/instruments", params={"featuredOnly": "true"}, headers=authorization()
    )
    kept = api.get(
        "/api/v1/market/instruments", params={"featuredOnly": "true"}, headers=authorization()
    )

    expected = [item for item in whole if item["isFeatured"]]
    assert featured.headers["content-type"] == "application/json"
    assert featured.json() == expected
    assert featured.content == kept.content
    assert 0 < len(expected) < len(whole)
    assert "KO" in {item["symbol"] for item in featured.json()}


def test_the_featured_filter_also_narrows_a_class_or_a_search(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    equities = api.get(
        "/api/v1/market/instruments",
        params={"assetClass": "EQUITY", "featuredOnly": "true"},
        headers=authorization(),
    ).json()
    found = api.get(
        "/api/v1/market/instruments",
        params={"query": "Coca", "featuredOnly": "true"},
        headers=authorization(),
    ).json()

    assert equities
    assert all(item["isFeatured"] and item["assetClass"] == "EQUITY" for item in equities)
    assert [item["symbol"] for item in found] == ["KO"]


def test_only_the_asked_instruments_are_read_to_check_they_are_active(
    database_engine: Engine,
) -> None:
    # Le risque et la performance vérifient leurs quelques symboles sans relire les 1 082
    # instruments à chaque requête (ADR-016 D11)
    repository = CatalogueRepository(database_engine)

    assert repository.active_symbols(["KO", "AIR", "ZZZ"]) == {"KO", "AIR"}
    assert repository.active_symbols([]) == set()


def test_the_catalogue_covers_every_asset_class_on_several_markets(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    instruments = api.get("/api/v1/market/instruments", headers=authorization()).json()

    per_class = Counter(instrument["assetClass"] for instrument in instruments)
    assert per_class == COUNT_BY_CLASS
    assert len(instruments) == CATALOGUE_SIZE
    assert {instrument["marketCode"] for instrument in instruments} == MARKETS_WITH_INSTRUMENTS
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
        # Un fournisseur : aucune raison d'être simulé
        "simulatedReason": None,
        # Aucun logo téléchargé dans cette base de test : monogramme à l'écran (EXT-65)
        "logoUrl": None,
        "sector": "CONSUMER_STAPLES",
        "isEtf": False,
        "sectorLabel": "Consommation de base",
        # Catalogue d'origine : dans le bandeau des cotations
        "isFeatured": True,
    }


def test_equities_are_spread_across_regions_and_sectors(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    listed = api.get(
        "/api/v1/market/instruments", params={"assetClass": "EQUITY"}, headers=authorization()
    ).json()
    funds = {item["symbol"]: item for item in listed if item["isEtf"]}
    # Un ETF s'échange comme une action, sans secteur : il en regroupe plusieurs (EXT-244)
    assert set(funds) == {"QQQ", "ACWI", "VXUS", "SOXX", "SXR8", "EUNL", "CAC", "CW8"}
    assert {fund["sector"] for fund in funds.values()} == {None}
    equities = [item for item in listed if not item["isEtf"]]
    currencies = Counter(equity["currency"] for equity in equities)
    sectors = Counter(equity["sector"] for equity in equities)

    # S&P 500 en dollars ; Euro Stoxx 50, CAC 40 et DAX en euros ; FTSE 100 en livres…
    assert currencies == {
        "USD": 503,
        "EUR": 97,
        "GBP": 97,
        "HKD": 85,
        "TND": 71,
        "INR": 50,
        "JPY": 30,
        "CHF": 19,
        "BRL": 2,
        "KRW": 1,
        "TWD": 1,
    }
    # Les 11 secteurs communs, chacun porté par plusieurs sociétés ; aucune action sans secteur
    assert len(sectors) == 11
    assert None not in sectors
    assert min(sectors.values()) >= 10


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
    # Sans fournisseur : toujours simulés, chacun avec sa raison exacte (EXT-58)
    assert routes["TN-2033"] == (None, None)
    assert routes["TUNINDEX"] == (None, None)
    reasons = {i["symbol"]: i["simulatedReason"] for i in instruments}
    assert "courbe de taux officielle" in reasons["TN-2033"]
    assert "Bourse de Tunis" in reasons["TUNINDEX"]
    assert all(
        (reasons[symbol] is None) == (provider is not None)
        for symbol, (provider, _) in routes.items()
    )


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
        ("DJI", "USD"),
        ("RUT", "USD"),
        ("IXIC", "USD"),
        ("NDX", "USD"),
        ("VIX", "USD"),
        ("CAC40", "EUR"),
        ("AEX", "EUR"),
        ("BEL20", "EUR"),
        ("DAX", "EUR"),
        ("STOXX600", "EUR"),
        ("FTSEMIB", "EUR"),
        ("IBEX35", "EUR"),
        ("FTSE100", "GBP"),
        ("SMI", "CHF"),
        ("N225", "JPY"),
        ("HSCEI", "HKD"),
        ("HSI", "HKD"),
        ("TAIEX", "TWD"),
        ("KOSPI", "KRW"),
        ("SENSEX", "INR"),
        ("NIFTY50", "INR"),
        ("NIFTYBANK", "INR"),
        ("IBOV", "BRL"),
        # Indices principaux des places du monde (migration 0046, ADR-043)
        ("AXJO", "AUD"),
        ("MXX", "MXN"),
        ("XU100", "TRY"),
        ("KLSE", "MYR"),
        ("JKSE", "IDR"),
        ("J200", "ZAR"),
        ("NZ50", "NZD"),
        ("PSEI", "PHP"),
        ("TASI", "SAR"),
        ("SSEC", "CNY"),
        ("SZSEC", "CNY"),
        ("STI", "SGD"),
        ("SET", "THB"),
        ("GSPTSE", "CAD"),
        ("WIG20", "PLN"),
        ("PSI20", "EUR"),
        ("ISEQ", "EUR"),
        ("OBX", "NOK"),
        ("ATX", "EUR"),
        ("BUX", "HUF"),
        ("OMX", "SEK"),
        ("OMXC25", "DKK"),
        ("OMXH25", "EUR"),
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

    # Celles d'origine, puis celles de l'étape D par pays émetteur et échéance
    assert [bond["symbol"] for bond in bonds] == [
        "UST-2028",
        "UST-2031",
        "UST-2035",
        "UST-2055",
        "BUND-2035",
        "OAT-2036",
        "BTP-2036",
        "TN-2033",
        "UST-2027",
        "UST-2029",
        "UST-2033",
        "UST-2045",
        "BUND-2028",
        "BUND-2031",
        "BUND-2033",
        "BUND-2041",
        "BUND-2056",
        "OAT-2028",
        "OAT-2031",
        "OAT-2056",
        "BTP-2028",
        "BTP-2031",
        "SPGB-2036",
        "DSL-2035",
        "OLO-2036",
        "RAGB-2035",
        "PGB-2035",
        "IGB-2035",
        "RFGB-2035",
        "GGB-2035",
        "TN-2030",
    ]
    # Sans accents ni casse : « pétrole » trouve aussi Marathon et Occidental Petroleum
    assert [instrument["symbol"] for instrument in found] == ["CL", "BZ", "MPC", "OXY"]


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
        # Chaque instrument a au moins un lien officiel (ADR-035)
        assert sheet.json()["officialLinks"], instrument["symbol"]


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
    assert [link["kind"] for link in bta["officialLinks"]] == ["CENTRAL_BANK", "MARKET"]
    assert "certificat" in bta["linkNote"]


def test_an_etf_sheet_names_its_index_and_its_issuer(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    sheet = api.get("/api/v1/market/instruments/SXR8", headers=authorization()).json()

    assert sheet["fund"] == {"issuer": "iShares (BlackRock)", "trackedIndex": "S&P 500"}
    assert sheet["isTradable"] is True
    assert sheet["equity"] is None
    assert sheet["officialLinks"][0]["url"] == "https://www.ishares.com/"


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
    # Places de l'étape D (Natural Earth, comme les autres)
    "LSE": ("Londres", 51.5019, -0.1187),
    "BORSA_ITALIANA": ("Milan", 45.4719, 9.2031),
    "BME": ("Madrid", 40.402, -3.6853),
    "EURONEXT_BRUSSELS": ("Bruxelles", 50.8353, 4.3314),
    "NASDAQ_HELSINKI": ("Helsinki", 60.1775, 24.9322),
    "CBOE_BZX": ("Chicago", 41.8319, -87.752),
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
    # Une place du monde n'a d'instrument repère que si son indice principal est coté (ADR-043)
    without_reference = {
        code for code, market in markets.items() if market["referenceSymbol"] is None
    }
    assert without_reference == set(WORLD_PLACE_CODES) - set(WORLD_PLACES_WITH_INDEX)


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
        "instruments",
        "officialOrigin",
        "nextSessionState",
        "referenceSymbol",
        "referenceName",
    }
    assert nyse["city"] == "New York"
    assert (nyse["referenceSymbol"], nyse["referenceName"]) == ("SPX", "S&P 500")
    assert nyse["officialOrigin"]["url"] == "https://www.nyse.com/"
    assert {"EQUITY", "INDEX"} >= {item["assetClass"] for item in nyse["instruments"]}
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


def test_a_page_of_instruments_is_filtered_counted_and_cut_by_the_server(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    paris_banks = api.get(
        "/api/v1/market/instruments/page",
        params={"marketCode": "EURONEXT_PARIS", "sector": "FINANCIALS", "size": 2},
        headers=authorization(),
    )

    assert paris_banks.status_code == 200
    body = paris_banks.json()
    assert (body["page"], body["size"]) == (0, 2)
    assert len(body["items"]) == 2
    assert body["totalCount"] > 2
    assert {item["marketCode"] for item in body["items"]} == {"EURONEXT_PARIS"}
    assert {item["sector"] for item in body["items"]} == {"FINANCIALS"}
    # Chaque option est comptée avec les autres filtres choisis, pas seulement sur la page : les
    # places gardent toutes les banques (on change de place sans tout effacer)
    facets = body["facets"]
    assert facets["assetClasses"] == [{"value": "EQUITY", "count": body["totalCount"]}]
    banks = api.get(
        "/api/v1/market/instruments/page",
        params={"sector": "FINANCIALS", "size": 1},
        headers=authorization(),
    ).json()
    assert sum(facet["count"] for facet in facets["markets"]) == banks["totalCount"]
    whole = api.get("/api/v1/market/instruments/page", headers=authorization()).json()["facets"]
    assert {facet["value"]: facet["count"] for facet in whole["assetClasses"]} == COUNT_BY_CLASS
    assert sum(facet["count"] for facet in whole["markets"]) == CATALOGUE_SIZE
    assert len(whole["sectors"]) == 11
    second = api.get(
        "/api/v1/market/instruments/page",
        params={"marketCode": "EURONEXT_PARIS", "sector": "FINANCIALS", "size": 2, "page": 1},
        headers=authorization(),
    ).json()
    assert {item["symbol"] for item in second["items"]}.isdisjoint(
        item["symbol"] for item in body["items"]
    )
    pounds = api.get(
        "/api/v1/market/instruments/page",
        params={"currency": "GBP", "assetClass": "EQUITY", "query": "barclays"},
        headers=authorization(),
    ).json()
    assert [item["symbol"] for item in pounds["items"]] == ["BARC"]


def publish_change(
    redis: Redis,
    symbol: str,
    previous_close: str,
    price: str,
    source: DataSource = DataSource.SIMULATED,
) -> None:
    """Dernière cotation, comme le fil des prix l'enregistre, avec la clôture de la veille."""
    quote = Quote(
        symbol=symbol,
        price=Decimal(price),
        session=SessionStatistics.opening(Decimal(previous_close), Decimal(price), 0),
        sequence=1,
        generated_at=FIXED_NOW,
        source=source,
    )
    redis.set(latest_quote_key(symbol), json.dumps(quote.to_message()))


def test_the_direction_of_the_day_comes_from_the_last_published_quote(
    api: TestClient, authorization: AuthorizationHeader, redis_client: Redis
) -> None:
    publish_change(redis_client, "KO", "60.00", "61.20")
    publish_change(redis_client, "PEP", "170.00", "168.50")
    publish_change(redis_client, "MCD", "290.00", "290.00")
    beverages = {"assetClass": "EQUITY", "currency": "USD", "query": "coca"}

    up = api.get(
        "/api/v1/market/instruments/page",
        params={"assetClass": "EQUITY", "currency": "USD", "dayMove": "UP", "size": 200},
        headers=authorization(),
    ).json()
    down = api.get(
        "/api/v1/market/instruments/page",
        params={"assetClass": "EQUITY", "currency": "USD", "dayMove": "DOWN", "size": 200},
        headers=authorization(),
    ).json()

    assert "KO" in {item["symbol"] for item in up["items"]}
    assert "PEP" in {item["symbol"] for item in down["items"]}
    # Un cours inchangé n'est ni en hausse ni en baisse
    assert "MCD" not in {item["symbol"] for item in up["items"] + down["items"]}
    # Le compte de chaque sens est celui que donne ce sens, choisi
    moves = {facet["value"]: facet["count"] for facet in up["facets"]["dayMoves"]}
    assert moves == {"UP": up["totalCount"], "DOWN": down["totalCount"]}
    coca = api.get(
        "/api/v1/market/instruments/page", params=beverages, headers=authorization()
    ).json()
    assert coca["facets"]["dayMoves"] == [{"value": "UP", "count": 1}]


def test_the_nature_of_each_value_filters_the_page_and_the_real_share_covers_the_catalogue(
    api: TestClient, authorization: AuthorizationHeader, redis_client: Redis
) -> None:
    # EXT-60 : KO différé (Yahoo), USD/TND officiel (BCT), le BTA simulé (aucune source)
    publish_change(redis_client, "KO", "60.00", "61.20", DataSource.REAL_DELAYED)
    publish_change(redis_client, "USDTND", "3.01", "3.02", DataSource.REAL_DELAYED)
    publish_change(redis_client, "TN-2033", "100.00", "100.10")

    def page(nature: str | None = None) -> dict[str, Any]:
        params: dict[str, str | int] = {"size": 200}
        if nature is not None:
            params["priceNature"] = nature
        answer: dict[str, Any] = api.get(
            "/api/v1/market/instruments/page", params=params, headers=authorization()
        ).json()
        return answer

    everything = page()
    official = {item["symbol"] for item in page("OFFICIAL")["items"]}
    delayed = {item["symbol"] for item in page("DELAYED")["items"]}
    simulated = {item["symbol"] for item in page("SIMULATED")["items"]}

    assert "USDTND" in official and "KO" not in official
    assert "KO" in delayed
    assert "TN-2033" in simulated
    natures = {facet["value"]: facet["count"] for facet in everything["facets"]["priceNatures"]}
    real = natures.get("OFFICIAL", 0) + natures.get("DELAYED", 0) + natures.get("COMPUTED", 0)
    # Part réelle de tout le catalogue, qu'un filtre ne change pas
    assert everything["realShare"] == pytest.approx(real / everything["totalCount"])
    assert page("SIMULATED")["realShare"] == everything["realShare"]
    refused = api.get(
        "/api/v1/market/instruments/page",
        params={"priceNature": "INVENTED"},
        headers=authorization(),
    )
    # Valeur inconnue : refusée comme toute entrée invalide du service
    assert refused.status_code == 400


def test_open_now_follows_the_rule_of_order_execution(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    summary = api.get("/api/v1/market/session-summary", headers=authorization()).json()

    everything = api.get("/api/v1/market/instruments/page", headers=authorization()).json()
    open_now = api.get(
        "/api/v1/market/instruments/page",
        params={"isTradableNow": "true", "size": 200},
        headers=authorization(),
    ).json()

    assert everything["facets"]["tradableNow"] == summary["tradableNow"]
    assert open_now["totalCount"] == summary["tradableNow"]
    # Un indice se suit sans se négocier : jamais « ouvert maintenant »
    assert "INDEX" not in {item["assetClass"] for item in open_now["items"]}


def test_a_page_with_an_unknown_filter_value_is_refused(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    for params in (
        {"sector": "LUXE"},
        {"size": 201},
        {"page": -1},
        {"currency": "eur"},
        {"dayMove": "FLAT"},
        {"isTradableNow": "peut-etre"},
    ):
        response = api.get(
            "/api/v1/market/instruments/page", params=params, headers=authorization()
        )
        assert response.status_code == 400, params


def test_an_equity_sheet_gives_its_sector_identifiers_and_index_lists(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    lvmh = api.get("/api/v1/market/instruments/MC", headers=authorization()).json()["equity"]

    assert (lvmh["sector"], lvmh["sectorLabel"]) == (
        "CONSUMER_DISCRETIONARY",
        "Consommation discrétionnaire",
    )
    # Activité détaillée du catalogue d'origine, gardée à côté du secteur commun
    assert lvmh["activity"] == "Luxe"
    assert [item["code"] for item in lvmh["indexLists"]] == ["CAC40", "SX5E"]
    assert lvmh["indexLists"][0]["sourceUrl"].startswith("https://en.wikipedia.org/wiki/")
    assert lvmh["isin"] == "FR0000121014"
