"""Paramètres des modèles (ADM-06), sur une vraie base : versionnés, bornés, audités, suivis."""

import json
from collections.abc import Callable, Iterator
from datetime import UTC, date, datetime
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from app.domain.market_simulator import DiffusionModel
from app.services.history_service import ensure_history
from app.services.price_feed_builder import build_price_feed
from app.services.simulation_repository import SimulationRepository
from floorlight_auth.testing import TokenFactory
from tests.integration.catalogue_facts import CATALOGUE_SIZE, COUNT_BY_CLASS

AuthorizationHeader = Callable[..., dict[str, str]]
ROUTE = "/api/v1/market/model-parameters"
NOW = datetime(2026, 10, 27, 14, tzinfo=UTC)


@pytest.fixture
def admin(token_factory: TokenFactory) -> dict[str, str]:
    token = token_factory.issue(
        roles=["ADMIN"], permissions=["simulation_settings:manage"], accountType="COLLABORATOR"
    )
    return {"Authorization": f"Bearer {token}", "X-Correlation-Id": "parametres-test-1"}


@pytest.fixture(autouse=True)
def original_parameters(database_engine: Engine) -> Iterator[None]:
    """Chaque test laisse les paramètres d'origine, sans action d'audit en attente."""
    with database_engine.connect() as connection:
        instruments = connection.execute(
            text("SELECT symbol, parameters, version FROM simulation_parameters")
        ).all()
        curves = connection.execute(text("SELECT * FROM curve_parameters")).mappings().all()
    yield
    with database_engine.begin() as connection:
        for symbol, parameters, version in instruments:
            connection.execute(
                text(
                    "UPDATE simulation_parameters SET parameters = CAST(:parameters AS jsonb), "
                    "version = :version WHERE symbol = :symbol"
                ),
                {"parameters": json.dumps(parameters), "version": version, "symbol": symbol},
            )
        for curve in curves:
            connection.execute(
                text(
                    """
                    UPDATE curve_parameters
                    SET mean_reversion = :mean_reversion, level_volatility = :level_volatility,
                        slope_volatility = :slope_volatility,
                        curvature_volatility = :curvature_volatility, version = :version
                    WHERE currency = :currency
                    """
                ),
                dict(curve),
            )
        connection.execute(text("DELETE FROM audit_outbox"))


def instrument(body: dict[str, Any], symbol: str) -> dict[str, Any]:
    found: dict[str, Any] = next(item for item in body["instruments"] if item["symbol"] == symbol)
    return found


def values(item: dict[str, Any]) -> dict[str, float]:
    return {parameter["name"]: parameter["value"] for parameter in item["parameters"]}


def with_value(item: dict[str, Any], name: str, value: float) -> dict[str, Any]:
    """Corps d'une modification : tous les paramètres lus, un seul changé, et la version lue."""
    changed = {**values(item), name: value}
    return {
        "parameters": [{"name": key, "value": number} for key, number in changed.items()],
        "version": item["version"],
    }


def outbox(engine: Engine) -> list[dict[str, Any]]:
    with engine.connect() as connection:
        rows = connection.execute(text("SELECT * FROM audit_outbox")).mappings()
        return [dict(row) for row in rows]


def test_each_class_lists_its_instruments_in_catalogue_order(
    api: TestClient, admin: dict[str, str], authorization: AuthorizationHeader
) -> None:
    # 956 actions : par symbole, Coca-Cola tombait à la 23e page ; l'ordre du catalogue met
    # d'abord les instruments d'origine, comme l'écran Marchés (ADR-016 D9)
    body = api.get(ROUTE, headers=admin).json()
    catalogue = api.get(
        "/api/v1/market/instruments", params={"assetClass": "EQUITY"}, headers=authorization()
    ).json()

    equities = [item["symbol"] for item in body["instruments"] if item["assetClass"] == "EQUITY"]
    assert equities == [item["symbol"] for item in catalogue]
    assert equities[0] == "KO"


def test_every_instrument_lists_the_parameters_of_its_model(
    api: TestClient, admin: dict[str, str]
) -> None:
    body = api.get(ROUTE, headers=admin).json()

    assert len(body["instruments"]) == CATALOGUE_SIZE
    # Actions d'abord, puis obligations, matières premières, devises et indices (ordre des classes)
    equities = COUNT_BY_CLASS["EQUITY"]
    assert [item["assetClass"] for item in body["instruments"][: equities + 1]] == [
        "EQUITY"
    ] * equities + ["BOND"]
    assert body["instruments"][-1]["assetClass"] == "INDEX"
    coca_cola = instrument(body, "KO")
    assert (coca_cola["model"], coca_cola["currency"]) == ("MERTON", "USD")
    assert values(coca_cola) == {
        "drift": 0.06,
        "volatility": 0.19,
        "jumpIntensity": 0.5,
        "jumpMean": -0.04,
        "jumpVolatility": 0.06,
    }
    # Valeurs par défaut : celles du catalogue, rétablies par « Réinitialiser » (ADR-022 D11)
    assert coca_cola["defaults"] == coca_cola["parameters"]
    assert values(instrument(body, "CL")).keys() == {"meanReversion", "longTermPrice", "volatility"}
    assert values(instrument(body, "EURUSD")).keys() == {"drift", "volatility"}
    assert instrument(body, "UST-2028")["parameters"] == []
    assert [curve["currency"] for curve in body["curves"]] == ["EUR", "TND", "USD"]
    usd = body["curves"][2]
    assert {item["name"]: item["value"] for item in usd["defaults"]} == {
        "meanReversion": 0.5,
        "levelVolatility": 0.008,
        "slopeVolatility": 0.01,
        "curvatureVolatility": 0.015,
    }
    limits = {limit["name"]: limit for limit in body["limits"]}
    assert (limits["volatility"]["minimum"], limits["volatility"]["maximum"]) == (0.01, 2.0)


def test_a_new_volatility_is_saved_audited_and_rebuilds_the_feed_but_not_the_replay(
    api: TestClient, admin: dict[str, str], database_engine: Engine
) -> None:
    repository = SimulationRepository(database_engine)
    before = repository.versions()
    coca_cola = instrument(api.get(ROUTE, headers=admin).json(), "KO")

    response = api.put(
        f"{ROUTE}/instruments/KO", json=with_value(coca_cola, "volatility", 0.25), headers=admin
    )

    assert response.status_code == 200
    assert values(response.json())["volatility"] == 0.25
    assert response.json()["version"] == coca_cola["version"] + 1
    # La valeur par défaut ne bouge pas : « Réinitialiser » rendra 19 %
    assert {item["name"]: item["value"] for item in response.json()["defaults"]}[
        "volatility"
    ] == 0.19
    after = repository.versions()
    # Le fil se reconstruit (paramètres) ; un rejeu en cours garde sa position (réglages)
    assert (after.settings, after.parameters) == (before.settings, before.parameters + 1)
    [event] = outbox(database_engine)
    assert (event["action"], event["target_type"], event["target_id"]) == (
        "SIMULATION_PARAMETERS_CHANGED",
        "INSTRUMENT",
        "KO",
    )
    assert event["details"] == {"volatility": "0.19 → 0.25"}
    assert event["correlation_id"] == "parametres-test-1"
    # Le fil reconstruit simule Coca-Cola avec la nouvelle volatilité
    ensure_history(database_engine, date(2026, 10, 27))
    feed = build_price_feed(
        database_engine, repository.engine_settings(), {}, NOW, seed=7, session_hours_override=False
    )
    model = next(item.model for item in feed.simulator.instruments if item.symbol == "KO")
    assert isinstance(model, DiffusionModel)
    assert model.volatility == 0.25


def test_the_curve_of_a_currency_is_adjusted_and_audited(
    api: TestClient, admin: dict[str, str], database_engine: Engine
) -> None:
    usd = next(c for c in api.get(ROUTE, headers=admin).json()["curves"] if c["currency"] == "USD")

    response = api.put(
        f"{ROUTE}/curves/USD", json=with_value(usd, "levelVolatility", 0.012), headers=admin
    )

    assert response.status_code == 200
    assert values(response.json())["levelVolatility"] == 0.012
    [event] = outbox(database_engine)
    assert (event["target_type"], event["target_id"]) == ("YIELD_CURVE", "USD")
    assert event["details"] == {"levelVolatility": "0.008 → 0.012"}


def test_unchanged_values_change_nothing(
    api: TestClient, admin: dict[str, str], database_engine: Engine
) -> None:
    before = SimulationRepository(database_engine).versions()
    coca_cola = instrument(api.get(ROUTE, headers=admin).json(), "KO")

    response = api.put(
        f"{ROUTE}/instruments/KO", json=with_value(coca_cola, "volatility", 0.19), headers=admin
    )

    assert response.json()["version"] == coca_cola["version"]
    assert SimulationRepository(database_engine).versions() == before
    assert outbox(database_engine) == []


@pytest.mark.parametrize(
    ("symbol", "name", "value", "code"),
    [
        ("KO", "volatility", 2.5, "PARAMETER_OUT_OF_RANGE"),
        ("EURUSD", "jumpIntensity", 1.0, "PARAMETERS_DO_NOT_FIT_MODEL"),
    ],
    ids=["hors des bornes", "sauts sur un modèle sans sauts"],
)
def test_parameters_that_break_a_rule_are_refused_and_nothing_changes(
    api: TestClient,
    admin: dict[str, str],
    database_engine: Engine,
    symbol: str,
    name: str,
    value: float,
    code: str,
) -> None:
    item = instrument(api.get(ROUTE, headers=admin).json(), symbol)

    response = api.put(
        f"{ROUTE}/instruments/{symbol}", json=with_value(item, name, value), headers=admin
    )

    assert response.status_code == 422
    assert response.json()["code"] == code
    assert outbox(database_engine) == []


def test_a_bond_says_its_price_follows_its_curve(api: TestClient, admin: dict[str, str]) -> None:
    response = api.put(
        f"{ROUTE}/instruments/UST-2028", json={"parameters": [], "version": 1}, headers=admin
    )

    assert response.status_code == 422
    assert response.json()["code"] == "NO_ADJUSTABLE_PARAMETER"


def test_parameters_changed_meanwhile_are_a_conflict(
    api: TestClient, admin: dict[str, str]
) -> None:
    coca_cola = instrument(api.get(ROUTE, headers=admin).json(), "KO")
    api.put(f"{ROUTE}/instruments/KO", json=with_value(coca_cola, "drift", 0.05), headers=admin)

    stale = api.put(
        f"{ROUTE}/instruments/KO", json=with_value(coca_cola, "drift", 0.07), headers=admin
    )

    assert stale.status_code == 409
    assert stale.json()["code"] == "PARAMETERS_CHANGED"


@pytest.mark.parametrize(
    ("route", "body", "status", "code"),
    [
        ("/instruments/ZZZ", {"parameters": [], "version": 1}, 404, "INSTRUMENT_NOT_FOUND"),
        ("/curves/JPY", {"parameters": [], "version": 1}, 404, "CURVE_NOT_FOUND"),
        (
            "/instruments/KO",
            {
                "parameters": [
                    {"name": "drift", "value": 0.05},
                    {"name": "drift", "value": 0.06},
                ],
                "version": 1,
            },
            400,
            "VALIDATION_FAILED",
        ),
        ("/curves/usd", {"parameters": [], "version": 1}, 400, "VALIDATION_FAILED"),
    ],
    ids=["symbole inconnu", "devise sans courbe", "paramètre en double", "devise mal écrite"],
)
def test_unknown_targets_and_malformed_requests_are_explained(
    api: TestClient,
    admin: dict[str, str],
    route: str,
    body: dict[str, Any],
    status: int,
    code: str,
) -> None:
    response = api.put(f"{ROUTE}{route}", json=body, headers=admin)

    assert response.status_code == status
    assert response.json()["code"] == code


def test_only_the_administrator_reads_or_changes_the_parameters(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    assert api.get(ROUTE, headers=authorization()).status_code == 403
    assert (
        api.put(
            f"{ROUTE}/instruments/KO",
            json={"parameters": [], "version": 1},
            headers=authorization(),
        ).status_code
        == 403
    )
