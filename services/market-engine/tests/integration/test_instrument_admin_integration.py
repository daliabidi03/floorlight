"""Administration des instruments et des sources (ADM-02), sur une vraie base."""

import json
from collections.abc import Callable, Iterator
from datetime import UTC, date, datetime
from decimal import Decimal
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from app.services.history_service import ensure_history
from app.services.price_feed_builder import build_price_feed
from app.services.simulation_repository import SimulationRepository
from floorlight_auth.testing import TokenFactory
from tests.integration.catalogue_facts import CATALOGUE_SIZE

AuthorizationHeader = Callable[..., dict[str, str]]
ROUTE = "/api/v1/market/admin/instruments"
SOURCES = "/api/v1/market/data-sources"
NOW = datetime(2026, 10, 27, 14, tzinfo=UTC)
# Une société cotée hors du catalogue (absente du CAC 40) : la créer ne heurte aucun instrument
BIC = {
    "symbol": "BB",
    "name": "Société BIC",
    "assetClass": "EQUITY",
    "marketCode": "EURONEXT_PARIS",
    "tickSize": "0.01",
    "lotSize": "1",
    "description": "Action : une part du capital de l'entreprise, cotée en bourse.",
    "referencePrice": "62.30",
    "terms": {"sector": "CONSUMER_STAPLES"},
}
BUND = {
    "symbol": "BUND-2030",
    "name": "Bund Allemagne 2,50 % 2030",
    "assetClass": "BOND",
    "marketCode": "BONDS_EUR",
    "tickSize": "0.001",
    "lotSize": "1",
    "description": "Obligation d'État.",
    "terms": {
        "issuer": "République fédérale d'Allemagne",
        "issuerCountry": "DE",
        "couponRate": "0.025",
        "maturityDate": "2030-08-15",
        "couponFrequency": 1,
        "creditSpreadBps": 0,
    },
}
ADDED = ("BB", "BUND-2030")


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
                    "SELECT symbol, name, description, history_symbol, attributes, quote_provider, "
                    "quote_delay_minutes FROM instruments"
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
                    SET name = :name, description = :description,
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
    markets = {item["assetClass"]: item["markets"] for item in choices["markets"]}
    assert [(m["code"], m["currency"]) for m in markets["EQUITY"]][:4] == [
        ("NYSE", "USD"),
        ("NASDAQ", "USD"),
        ("EURONEXT_PARIS", "EUR"),
        ("EURONEXT_AMSTERDAM", "EUR"),
    ]
    assert ("BVMT", "TND") in [(m["code"], m["currency"]) for m in markets["EQUITY"]]
    assert [m["code"] for m in markets["BOND"]] == ["BONDS_US", "BONDS_EUR", "BONDS_TND"]
    assert markets["INDEX"] == markets["EQUITY"]
    assert choices["pairCurrencies"][:5] == ["USD", "EUR", "GBP", "JPY", "CHF"]
    assert "TND" in choices["pairCurrencies"]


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


def test_a_new_equity_gets_its_model_its_history_and_joins_the_price_feed(
    api: TestClient,
    admin: dict[str, str],
    authorization: AuthorizationHeader,
    database_engine: Engine,
) -> None:
    repository = SimulationRepository(database_engine)
    before = repository.versions()

    response = api.post(ROUTE, json=BIC, headers=admin)

    assert response.status_code == 201
    created = response.json()
    assert (created["currency"], created["referencePrice"], created["version"]) == (
        "EUR",
        "62.30",
        1,
    )
    model = api.get("/api/v1/market/model-parameters", headers=admin).json()
    bic = next(item for item in model["instruments"] if item["symbol"] == "BB")
    assert bic["model"] == "MERTON"
    # Ses paramètres de départ sont aussi ses valeurs par défaut (« Réinitialiser »)
    assert bic["defaults"] == bic["parameters"]
    with database_engine.connect() as connection:
        days = connection.execute(
            text(
                "SELECT count(*) FROM candles WHERE symbol = 'BB' AND series = 'HISTORICAL' "
                "AND timeframe = 'D1'"
            )
        ).scalar_one()
    assert days == 1_260  # 5 ans de séances, synthétiques
    assert repository.versions().parameters == before.parameters + 1
    catalogue = api.get("/api/v1/market/instruments", headers=authorization()).json()
    assert "BB" in {item["symbol"] for item in catalogue}
    sheet = api.get("/api/v1/market/instruments/BB", headers=authorization()).json()
    assert sheet["referencePrice"]["source"].startswith("Saisi par l'administrateur le ")
    # Le secteur choisi est un des 11 secteurs communs, sur la fiche comme dans les filtres
    assert (sheet["equity"]["sector"], sheet["equity"]["sectorLabel"]) == (
        "CONSUMER_STAPLES",
        "Consommation de base",
    )
    feed = build_price_feed(
        database_engine, repository.engine_settings(), {}, NOW, seed=7, session_hours_override=False
    )
    assert "BB" in {item.symbol for item in feed.simulator.instruments}
    [event] = outbox(database_engine)
    assert (event["action"], event["target_id"]) == ("INSTRUMENT_CREATED", "BB")
    assert event["details"] == {
        "name": "Société BIC",
        "assetClass": "EQUITY",
        "marketCode": "EURONEXT_PARIS",
    }


def test_a_new_bond_is_priced_on_the_curve_of_its_currency(
    api: TestClient, admin: dict[str, str]
) -> None:
    response = api.post(ROUTE, json=BUND, headers=admin)

    assert response.status_code == 201
    created = response.json()
    assert created["currency"] == "EUR"
    assert created["terms"]["maturityDate"] == "2030-08-15"
    # Coupon de 2,5 % et taux de la courbe EUR d'environ 2,5 à 3 % sur 4 ans : près du pair
    assert Decimal("95") < Decimal(created["referencePrice"]) < Decimal("102")


@pytest.mark.parametrize(
    ("changes", "status", "code"),
    [
        ({"marketCode": "CME_GLOBEX"}, 422, "MARKET_NOT_FOR_CLASS"),
        ({"referencePrice": None}, 422, "REFERENCE_PRICE_REQUIRED"),
        ({"terms": {}}, 422, "TERMS_INCOMPLETE"),
        ({"symbol": "KO"}, 409, "INSTRUMENT_SYMBOL_TAKEN"),
        ({"symbol": "bb"}, 400, "VALIDATION_FAILED"),
        ({"tickSize": "0"}, 400, "VALIDATION_FAILED"),
    ],
    ids=[
        "place d'une autre classe",
        "sans prix de départ",
        "sans secteur",
        "symbole déjà pris",
        "symbole mal écrit",
        "pas de cotation nul",
    ],
)
def test_an_inconsistent_instrument_is_refused_and_nothing_is_written(
    api: TestClient,
    admin: dict[str, str],
    database_engine: Engine,
    changes: dict[str, Any],
    status: int,
    code: str,
) -> None:
    response = api.post(ROUTE, json={**BIC, **changes}, headers=admin)

    assert response.status_code == status
    assert response.json()["code"] == code
    assert outbox(database_engine) == []
    assert catalogue_size(api, admin) == CATALOGUE_SIZE


def test_the_descriptive_information_changes_and_is_audited(
    api: TestClient, admin: dict[str, str], database_engine: Engine
) -> None:
    repository = SimulationRepository(database_engine)
    before = repository.versions()
    ko = instrument(api, admin, "KO")
    update = {
        "name": "The Coca-Cola Company",
        "description": ko["description"],
        "historySymbol": "KO",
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
    # Le symbole chez le fournisseur n'a pas changé : le fil des prix n'est pas reconstruit
    assert repository.versions() == before
    [event] = outbox(database_engine)
    assert event["details"] == {
        "name": "Coca-Cola → The Coca-Cola Company",
        "sector": "CONSUMER_STAPLES → CONSUMER_DISCRETIONARY",
    }


def test_the_provider_symbol_decides_who_quotes_the_instrument(
    api: TestClient, admin: dict[str, str], authorization: AuthorizationHeader
) -> None:
    def route_of(symbol: str) -> tuple[object, object]:
        catalogue = api.get("/api/v1/market/instruments", headers=authorization()).json()
        found = next(item for item in catalogue if item["symbol"] == symbol)
        return found["quoteProvider"], found["quoteDelayMinutes"]

    def set_history_symbol(symbol: str, history_symbol: str | None) -> None:
        current = instrument(api, admin, symbol)
        update = {
            "name": current["name"],
            "description": current["description"],
            "historySymbol": history_symbol,
            "version": current["version"],
            **{key: value for key, value in current["terms"].items() if value is not None},
        }
        assert api.put(f"{ROUTE}/{symbol}", json=update, headers=admin).status_code == 200

    # Sans symbole chez Yahoo, Airbus reste simulé en Réel différé ; avec, il retrouve Yahoo et
    # le délai de sa place (Euronext Paris : 15 min)
    set_history_symbol("AIR", None)
    assert route_of("AIR") == (None, None)
    set_history_symbol("AIR", "AIR.PA")
    assert route_of("AIR") == ("YAHOO_FINANCE", 15)
    # Le dinar reste à la BCT, même si son symbole d'historique change
    set_history_symbol("USDTND", "USDTND=X")
    assert route_of("USDTND") == ("BCT", None)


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
    assert api.post(ROUTE, json=BIC, headers=authorization()).status_code == 403
    assert api.get(SOURCES, headers=authorization()).status_code == 403
