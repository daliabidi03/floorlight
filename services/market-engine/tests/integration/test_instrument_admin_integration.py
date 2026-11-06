"""Administration des instruments et des sources (ADM-02), sur une vraie base."""

import json
from collections.abc import Callable, Iterator
from datetime import UTC, date, datetime
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from app.services.catalogue_repository import CatalogueRepository
from app.services.data_refresh_service import DataFeed, DataRefreshService
from app.services.history_service import ensure_history
from app.services.official_links import LinkKind, link_note_for, links_for
from app.services.price_feed_builder import build_price_feed
from app.services.simulation_repository import SimulationRepository
from floorlight_auth.testing import TokenFactory
from tests.integration.catalogue_facts import CATALOGUE_SIZE

AuthorizationHeader = Callable[..., dict[str, str]]
ROUTE = "/api/v1/market/admin/instruments"
SOURCES = "/api/v1/market/data-sources"
ROUTE_REFRESHES = "/api/v1/market/admin/data-refreshes"
NOW = datetime(2026, 10, 27, 14, tzinfo=UTC)
ADDED = ("BB",)


@pytest.fixture
def admin(token_factory: TokenFactory) -> dict[str, str]:
    token = token_factory.issue(
        roles=["ADMIN"],
        permissions=["market_data:manage", "market:read", "simulation_settings:manage"],
        accountType="COLLABORATOR",
    )
    return {"Authorization": f"Bearer {token}", "X-Correlation-Id": "instruments-test-1"}


@pytest.fixture(autouse=True)
def original_catalogue(database_engine: Engine) -> Iterator[None]:
    """Chaque test laisse le catalogue et les sources d'origine, sans action d'audit en attente."""
    ensure_history(database_engine, date(2026, 10, 27))
    with database_engine.connect() as connection:
        instruments = (
            connection.execute(
                text(
                    "SELECT symbol, name, description, history_symbol, attributes, sector, "
                    "quote_provider, quote_delay_minutes FROM instruments"
                )
            )
            .mappings()
            .all()
        )
        sources = connection.execute(text("SELECT code, name, url, licence FROM data_sources"))
        sources_before = [dict(row) for row in sources.mappings()]
    yield
    with database_engine.begin() as connection:
        for table in ("candles", "history_ranges", "simulation_parameters", "instruments"):
            connection.execute(
                text(f"DELETE FROM {table} WHERE symbol = ANY(:added)"),  # noqa: S608 : nom fixe
                {"added": list(ADDED)},
            )
        for row in instruments:
            connection.execute(
                text(
                    """
                    UPDATE instruments
                    SET name = :name, description = :description, sector = :sector,
                        history_symbol = :history_symbol, quote_provider = :quote_provider,
                        quote_delay_minutes = :quote_delay_minutes,
                        attributes = CAST(:attributes AS jsonb), is_active = true, version = 1
                    WHERE symbol = :symbol
                    """
                ),
                {**dict(row), "attributes": json.dumps(row["attributes"])},
            )
        for source in sources_before:
            connection.execute(
                text(
                    "UPDATE data_sources SET name = :name, url = :url, licence = :licence, "
                    "version = 1 WHERE code = :code"
                ),
                source,
            )
        connection.execute(text("DELETE FROM data_refreshes"))
        connection.execute(text("DELETE FROM audit_outbox"))


def outbox(engine: Engine) -> list[dict[str, Any]]:
    with engine.connect() as connection:
        rows = connection.execute(text("SELECT * FROM audit_outbox ORDER BY occurred_at"))
        return [dict(row) for row in rows.mappings()]


def instrument(api: TestClient, admin: dict[str, str], symbol: str) -> dict[str, Any]:
    found: dict[str, Any] = api.get(f"{ROUTE}/{symbol}", headers=admin).json()
    return found


def catalogue_size(api: TestClient, admin: dict[str, str]) -> int:
    count: int = api.get(ROUTE, params={"size": 1}, headers=admin).json()["totalCount"]
    return count


def test_every_instrument_is_listed_and_the_markets_of_each_class_are_offered(
    api: TestClient, admin: dict[str, str]
) -> None:
    body = api.get(ROUTE, headers=admin).json()
    choices = api.get(f"{ROUTE}/choices", headers=admin).json()

    assert body["totalCount"] == CATALOGUE_SIZE
    assert len(body["items"]) == 50
    ko = instrument(api, admin, "KO")
    assert (ko["currency"], ko["terms"]["sector"], ko["isActive"]) == (
        "USD",
        "CONSUMER_STAPLES",
        True,
    )
    assert instrument(api, admin, "UST-2028")["terms"]["couponFrequency"] == 2
    assert api.get(f"{ROUTE}/ZZZ", headers=admin).status_code == 404
    # Les places réellement présentes au catalogue, pour filtrer la liste
    markets = {item["assetClass"]: item["markets"] for item in choices["markets"]}
    assert {"BVMT", "LSE"} <= {market["code"] for market in markets["EQUITY"]}
    assert {market["code"] for market in markets["BOND"]} == {
        "BONDS_US",
        "BONDS_EUR",
        "BONDS_TND",
    }


def test_the_list_is_searched_filtered_sorted_and_paged_by_the_server(
    api: TestClient, admin: dict[str, str]
) -> None:
    def symbols(**params: str) -> list[str]:
        body = api.get(ROUTE, params={**params, "size": "200"}, headers=admin).json()
        return [item["symbol"] for item in body["items"]]

    # Sans casse ni accents, dans le nom ou l'ISIN
    assert symbols(query="societe generale") == ["GLE"]
    assert symbols(query="US1912161007") == ["KO"]
    paris = symbols(marketCode="EURONEXT_PARIS", assetClass="EQUITY", sort="NAME")
    assert paris == sorted(paris, key=lambda symbol: instrument(api, admin, symbol)["name"])
    descending = symbols(assetClass="FOREX", sort="SYMBOL", direction="DESC")
    assert descending == sorted(descending, reverse=True)
    first = api.get(ROUTE, params={"size": 2, "page": 0}, headers=admin).json()["items"]
    second = api.get(ROUTE, params={"size": 2, "page": 1}, headers=admin).json()["items"]
    assert {item["symbol"] for item in first}.isdisjoint(item["symbol"] for item in second)
    assert symbols(status="ARCHIVED") == []
    for params in ({"sort": "PRIX"}, {"direction": "UP"}, {"status": "PERDU"}, {"size": 201}):
        assert api.get(ROUTE, params=params, headers=admin).status_code == 400, params


def test_the_filtered_list_is_exported_for_excel_in_the_order_of_the_sort(
    api: TestClient, admin: dict[str, str]
) -> None:
    response = api.get(
        f"{ROUTE}/export",
        params={"assetClass": "FOREX", "sort": "SYMBOL", "direction": "DESC"},
        headers=admin,
    )

    assert response.status_code == 200
    assert response.headers["content-type"].startswith("text/csv")
    assert "instruments-floorlight.csv" in response.headers["content-disposition"]
    lines = response.content.decode("utf-8").split("\r\n")
    assert lines[0].startswith("\ufeffSymbole;Nom;Classe d'actifs;Place;Devise;")
    exported = [line.split(";")[0] for line in lines[1:]]
    assert exported == sorted(exported, reverse=True)
    assert all(";Paire de devises;" in line for line in lines[1:])
    assert (
        len(exported)
        == api.get(ROUTE, params={"assetClass": "FOREX", "size": 1}, headers=admin).json()[
            "totalCount"
        ]
    )


def test_nobody_creates_an_instrument_through_the_api(
    api: TestClient, admin: dict[str, str], database_engine: Engine
) -> None:
    """Créer un instrument de toutes pièces inventerait un actif réel (ADR-035) : il n'entre que
    par l'import du catalogue, avec ses sources."""
    invented = {
        "symbol": "BB",
        "name": "Société BIC",
        "assetClass": "EQUITY",
        "marketCode": "EURONEXT_PARIS",
        "tickSize": "0.01",
        "lotSize": "1",
        "description": "Action.",
        "referencePrice": "62.30",
    }

    response = api.post(ROUTE, json=invented, headers=admin)

    assert response.status_code == 405
    assert outbox(database_engine) == []
    assert catalogue_size(api, admin) == CATALOGUE_SIZE


@pytest.mark.parametrize(
    "field",
    [
        {"historySymbol": "KO.PA"},
        {"tickSize": "0.5"},
        {"currency": "EUR"},
        {"referencePrice": "1"},
        {"marketCode": "XETRA"},
        {"creditSpreadBps": 10},
    ],
)
def test_a_correction_cannot_touch_anything_but_the_descriptive_texts(
    api: TestClient, admin: dict[str, str], database_engine: Engine, field: dict[str, object]
) -> None:
    ko = instrument(api, admin, "KO")
    update = {"name": ko["name"], "description": "Autre.", "version": ko["version"], **field}

    response = api.put(f"{ROUTE}/KO", json=update, headers=admin)

    assert response.status_code == 400
    assert outbox(database_engine) == []
    assert instrument(api, admin, "KO")["description"] == ko["description"]


def test_the_descriptive_information_changes_and_is_audited(
    api: TestClient, admin: dict[str, str], database_engine: Engine
) -> None:
    repository = SimulationRepository(database_engine)
    before = repository.versions()
    ko = instrument(api, admin, "KO")
    update = {
        "name": "The Coca-Cola Company",
        "description": ko["description"],
        "sector": "CONSUMER_DISCRETIONARY",
        "version": ko["version"],
    }

    response = api.put(f"{ROUTE}/KO", json=update, headers=admin)

    assert response.status_code == 200
    changed = response.json()
    assert (changed["name"], changed["terms"]["sector"]) == (
        "The Coca-Cola Company",
        "CONSUMER_DISCRETIONARY",
    )
    assert changed["tickSize"] == ko["tickSize"]  # les caractéristiques financières ne bougent pas
    # Un texte ne change rien aux cotations : le fil des prix n'est pas reconstruit
    assert repository.versions() == before
    [event] = outbox(database_engine)
    assert event["details"] == {
        "name": "Coca-Cola → The Coca-Cola Company",
        "sector": "CONSUMER_STAPLES → CONSUMER_DISCRETIONARY",
    }


def test_every_instrument_of_the_catalogue_has_an_official_link(
    api: TestClient, admin: dict[str, str], database_engine: Engine
) -> None:
    catalogue = CatalogueRepository(database_engine).list_instruments()

    without_link = [item.symbol for item in catalogue if not links_for(item)]
    no_reason = [
        item.symbol
        for item in catalogue
        if all(link.kind is LinkKind.MARKET for link in links_for(item))
        and link_note_for(item, links_for(item)) is None
    ]

    assert without_link == []
    assert no_reason == []


def test_an_instrument_opened_by_the_administrator_gives_its_links_and_its_history(
    api: TestClient, admin: dict[str, str]
) -> None:
    opened = instrument(api, admin, "KO")

    assert "MARKET" in {link["kind"] for link in opened["officialLinks"]}
    assert opened["linkNote"] is None
    history = opened["history"]
    assert history["firstDay"] < history["lastDay"]
    assert history["sessions"] > 1_000
    assert history["sourceName"]
    assert history["officialPage"]["kind"] == "HISTORY"


def test_a_tunisian_treasury_bond_has_links_and_says_why_the_treasury_is_missing(
    api: TestClient, admin: dict[str, str]
) -> None:
    opened = instrument(api, admin, "TN-2033")

    assert {link["kind"] for link in opened["officialLinks"]} == {"CENTRAL_BANK", "MARKET"}
    assert "certificat de sécurité" in opened["linkNote"]
    assert opened["history"]["officialPage"]["url"].startswith("https://tunis-stockexchange.com/")


def test_an_archived_instrument_keeps_its_links_and_history_for_the_administrator(
    api: TestClient, admin: dict[str, str]
) -> None:
    ko = instrument(api, admin, "KO")
    api.put(f"{ROUTE}/KO/status", json={"isActive": False, "version": ko["version"]}, headers=admin)

    opened = instrument(api, admin, "KO")

    assert opened["isActive"] is False
    assert opened["officialLinks"] != []
    assert opened["history"] is not None


def test_a_refresh_is_requested_taken_once_and_audited(
    api: TestClient, admin: dict[str, str], database_engine: Engine
) -> None:
    accepted = api.post(f"{ROUTE_REFRESHES}/NEWS", headers=admin)
    pending = next(
        item for item in api.get(ROUTE_REFRESHES, headers=admin).json() if item["feed"] == "NEWS"
    )
    service = DataRefreshService(database_engine)

    is_taken = service.take(DataFeed.NEWS, NOW)
    is_taken_again = service.take(DataFeed.NEWS, NOW)

    assert accepted.status_code == 202
    assert pending["requestedAt"] is not None
    assert pending["handledAt"] is None
    assert (is_taken, is_taken_again) == (True, False)
    assert [event["action"] for event in outbox(database_engine)] == ["DATA_REFRESH_REQUESTED"]


def test_an_unknown_feed_cannot_be_refreshed(api: TestClient, admin: dict[str, str]) -> None:
    assert api.post(f"{ROUTE_REFRESHES}/YAHOO", headers=admin).status_code == 400


def test_each_source_gives_its_state(api: TestClient, admin: dict[str, str]) -> None:
    sources = {item["code"]: item for item in api.get(SOURCES, headers=admin).json()}

    assert sources["SIMULATED"]["state"] == "INTERNAL"
    assert sources["NATURAL_EARTH"]["state"] == "IMPORT"
    assert sources["BBC_RSS"]["state"] in {"UP_TO_DATE", "LATE", "NEVER"}


def test_a_change_meanwhile_is_a_conflict_and_an_unknown_symbol_is_not_found(
    api: TestClient, admin: dict[str, str]
) -> None:
    ko = instrument(api, admin, "KO")
    update = {"name": "Coca", "description": ko["description"], "version": ko["version"]}
    api.put(f"{ROUTE}/KO", json=update, headers=admin)

    stale = api.put(f"{ROUTE}/KO", json=update, headers=admin)
    unknown = api.put(f"{ROUTE}/ZZZ", json=update, headers=admin)

    assert (stale.status_code, stale.json()["code"]) == (409, "INSTRUMENT_CHANGED")
    assert (unknown.status_code, unknown.json()["code"]) == (404, "INSTRUMENT_NOT_FOUND")


def test_an_archived_instrument_leaves_the_catalogue_and_the_feed_until_reactivated(
    api: TestClient,
    admin: dict[str, str],
    authorization: AuthorizationHeader,
    database_engine: Engine,
) -> None:
    repository = SimulationRepository(database_engine)
    ko = instrument(api, admin, "KO")

    archived = api.put(
        f"{ROUTE}/KO/status", json={"isActive": False, "version": ko["version"]}, headers=admin
    ).json()
    catalogue = api.get("/api/v1/market/instruments", headers=authorization()).json()
    feed = build_price_feed(
        database_engine, repository.engine_settings(), {}, NOW, seed=7, session_hours_override=False
    )
    sheet = api.get("/api/v1/market/instruments/KO", headers=authorization())
    reactivated = api.put(
        f"{ROUTE}/KO/status", json={"isActive": True, "version": archived["version"]}, headers=admin
    ).json()

    assert archived["isActive"] is False
    assert "KO" not in {item["symbol"] for item in catalogue}
    assert "KO" not in {item.symbol for item in feed.simulator.instruments}
    assert sheet.status_code == 404
    assert reactivated["isActive"] is True
    assert [event["details"] for event in outbox(database_engine)] == [
        {"isActive": "actif → archivé"},
        {"isActive": "archivé → actif"},
    ]


def test_the_central_bank_of_tunisia_is_cited_with_its_personal_use_clause(
    api: TestClient, admin: dict[str, str]
) -> None:
    sources = api.get(SOURCES, headers=admin).json()

    bct = next(source for source in sources if source["code"] == "BCT_RATES")
    # Migration 0020 : termes.pdf réserve les données du site à un usage personnel (ADR-010 D2)
    assert "fins exclusivement personnelles" in bct["licence"]
    assert "aucune clause" not in bct["licence"]


def test_a_data_source_is_corrected_and_audited(
    api: TestClient, admin: dict[str, str], database_engine: Engine
) -> None:
    sources = api.get(SOURCES, headers=admin).json()
    yahoo = next(source for source in sources if source["code"] == "YAHOO_FINANCE")
    update = {
        "name": yahoo["name"],
        "url": yahoo["url"],
        "licence": "Conditions d'utilisation de Yahoo, relues le 28/10/2026",
        "version": yahoo["version"],
    }

    response = api.put(f"{SOURCES}/YAHOO_FINANCE", json=update, headers=admin)
    stale = api.put(f"{SOURCES}/YAHOO_FINANCE", json=update, headers=admin)
    script = api.put(
        f"{SOURCES}/YAHOO_FINANCE",
        json={**update, "url": "javascript:alert(1)", "version": yahoo["version"] + 1},
        headers=admin,
    )

    assert response.json()["licence"] == "Conditions d'utilisation de Yahoo, relues le 28/10/2026"
    assert (stale.status_code, stale.json()["code"]) == (409, "DATA_SOURCE_CHANGED")
    assert (script.status_code, script.json()["code"]) == (422, "SOURCE_LINK_NOT_ALLOWED")
    [event] = outbox(database_engine)
    assert (event["action"], event["target_id"]) == ("DATA_SOURCE_UPDATED", "YAHOO_FINANCE")
    assert list(event["details"]) == ["licence"]


def test_only_the_administrator_manages_instruments_and_sources(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    assert api.get(ROUTE, headers=authorization()).status_code == 403
    assert api.post(f"{ROUTE_REFRESHES}/NEWS", headers=authorization()).status_code == 403
    assert api.get(SOURCES, headers=authorization()).status_code == 403
