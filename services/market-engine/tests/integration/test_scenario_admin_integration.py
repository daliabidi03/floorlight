"""Gestion des scénarios de marché sur une vraie base (ADM-10 ; ADR-025 D6) : liste et recherche,
création, modification, archivage, journal d'audit, et refus expliqués."""

import json
from collections.abc import Callable, Iterator
from pathlib import Path
from typing import Any
from uuid import UUID, uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from floorlight_auth.testing import TokenFactory

ADMIN_ROUTE = "/api/v1/market/admin/market-scenarios"
SCENARIOS_FILE = Path(__file__).parents[2] / "alembic" / "data" / "scenarios_de_marche.json"
NEW_CODE = "krach-du-cours"


@pytest.fixture
def instructor(token_factory: TokenFactory) -> Callable[..., dict[str, str]]:
    def header(
        user: UUID | None = None,
        permissions: tuple[str, ...] = ("market_scenario:manage", "academy:learn"),
    ) -> dict[str, str]:
        token = token_factory.issue(
            sub=str(user or uuid4()), roles=["INSTRUCTOR"], permissions=list(permissions)
        )
        return {"Authorization": f"Bearer {token}"}

    return header


@pytest.fixture
def created_scenario(database_engine: Engine) -> Iterator[None]:
    """Le scénario créé par le test est retiré ensuite, avec ses parties."""
    yield
    with database_engine.begin() as connection:
        connection.execute(
            text("DELETE FROM scenario_runs WHERE scenario_code = :code"), {"code": NEW_CODE}
        )
        connection.execute(
            text("DELETE FROM market_scenarios WHERE code = :code"), {"code": NEW_CODE}
        )


def definition(**changes: Any) -> dict[str, Any]:
    """Le krach livré, sous un autre code et un autre titre."""
    krach: dict[str, Any] = json.loads(SCENARIOS_FILE.read_text(encoding="utf-8"))["scenarios"][0]
    return krach | {"code": NEW_CODE, "title": "Le krach du cours"} | changes


def audit_actions(engine: Engine) -> list[str]:
    with engine.connect() as connection:
        rows = connection.execute(
            text("SELECT action FROM audit_outbox WHERE target_id = :code ORDER BY occurred_at"),
            {"code": NEW_CODE},
        )
        return [row.action for row in rows]


@pytest.mark.usefixtures("created_scenario")
def test_an_instructor_writes_edits_and_archives_a_scenario(
    api: TestClient, instructor: Callable[..., dict[str, str]], database_engine: Engine
) -> None:
    headers = instructor()
    created = api.post(ADMIN_ROUTE, json=definition(), headers=headers)

    assert created.status_code == 201, created.text
    body = created.json()
    assert body["code"] == NEW_CODE
    assert body["runCount"] == 0
    assert body["definition"]["lesson"].startswith("Un krach arrive sans prévenir")
    assert body["objectiveText"] == "Ne jamais perdre plus de 10\u00a0% depuis le plus haut."

    # Placé en fin de liste, jouable tout de suite
    playable = api.get("/api/v1/market/scenarios", headers=headers).json()
    assert playable[-1]["code"] == NEW_CODE
    run = api.post(
        "/api/v1/market/scenario-runs", json={"scenarioCode": NEW_CODE}, headers=headers
    ).json()

    edited = api.put(
        f"{ADMIN_ROUTE}/{NEW_CODE}",
        json=definition(title="Le krach, version courte"),
        headers=headers,
    )
    assert edited.status_code == 200
    assert edited.json()["title"] == "Le krach, version courte"
    assert edited.json()["runCount"] == 1
    # La partie commencée garde la copie prise à son départ
    started = api.get(f"/api/v1/market/scenario-runs/{run['id']}", headers=headers).json()
    assert started["scenario"]["title"] == "Le krach du cours"

    archived = api.patch(
        f"{ADMIN_ROUTE}/{NEW_CODE}/status", json={"isArchived": True}, headers=headers
    )
    assert archived.json()["isArchived"] is True
    playable = api.get("/api/v1/market/scenarios", headers=headers).json()
    assert NEW_CODE not in [item["code"] for item in playable]
    restored = api.patch(
        f"{ADMIN_ROUTE}/{NEW_CODE}/status", json={"isArchived": False}, headers=headers
    )
    assert restored.json()["isArchived"] is False

    assert audit_actions(database_engine) == [
        "MARKET_SCENARIO_CREATED",
        "MARKET_SCENARIO_UPDATED",
        "MARKET_SCENARIO_ARCHIVED",
        "MARKET_SCENARIO_RESTORED",
    ]


def test_the_list_is_searched_without_accents(
    api: TestClient, instructor: Callable[..., dict[str, str]]
) -> None:
    found = api.get(ADMIN_ROUTE, params={"query": "liquidite"}, headers=instructor()).json()
    assert [item["code"] for item in found] == ["crise-de-liquidite"]
    everything = api.get(ADMIN_ROUTE, headers=instructor()).json()
    assert [item["code"] for item in everything][:8] == [
        "crise-2008",
        "covid-2020",
        "taux-2022",
        "krach",
        "hausse-des-taux",
        "bulle",
        "flash-crash",
        "crise-de-liquidite",
    ]


@pytest.mark.usefixtures("created_scenario")
def test_impossible_scenarios_are_explained(
    api: TestClient, instructor: Callable[..., dict[str, str]]
) -> None:
    headers = instructor()
    taken = api.post(ADMIN_ROUTE, json=definition(code="krach"), headers=headers)
    assert taken.status_code == 409
    assert taken.json()["code"] == "SCENARIO_CODE_TAKEN"

    krach = definition()
    too_short = definition(phases=krach["phases"][1:2])
    refused = api.post(ADMIN_ROUTE, json=too_short, headers=headers)
    assert refused.status_code == 422
    assert refused.json()["code"] == "INVALID_SCENARIO"
    assert "Durée totale" in refused.json()["detail"]

    over_allocated = api.post(
        ADMIN_ROUTE, json=definition(allocation={"ACTIONS": 0.8, "OR": 0.3}), headers=headers
    )
    assert over_allocated.status_code == 422

    renamed = api.put(f"{ADMIN_ROUTE}/krach", json=definition(), headers=headers)
    assert renamed.status_code == 422
    assert renamed.json()["code"] == "SCENARIO_CODE_CHANGED"
    assert api.get(f"{ADMIN_ROUTE}/inconnu", headers=headers).status_code == 404


def test_managing_scenarios_needs_the_permission(
    api: TestClient, instructor: Callable[..., dict[str, str]]
) -> None:
    learner = instructor(permissions=("academy:learn",))
    assert api.get(ADMIN_ROUTE, headers=learner).status_code == 403
    assert api.post(ADMIN_ROUTE, json=definition(), headers=learner).status_code == 403


def test_a_real_crisis_cannot_be_rewritten(
    api: TestClient, instructor: Callable[..., dict[str, str]]
) -> None:
    answer = api.put(
        f"{ADMIN_ROUTE}/crise-2008", json=definition(code="crise-2008"), headers=instructor()
    )

    assert answer.status_code == 422
    assert answer.json()["code"] == "HISTORICAL_SCENARIO"
    listed = api.get(ADMIN_ROUTE, headers=instructor()).json()
    assert next(item for item in listed if item["code"] == "crise-2008")["isHistorical"] is True
    assert next(item for item in listed if item["code"] == "krach")["isHistorical"] is False
