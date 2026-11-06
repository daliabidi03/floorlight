"""Les résultats de tous les utilisateurs, pour l'administration (ADM-08)."""

import json
from collections.abc import Callable
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from tests.integration.conftest import FIXED_NOW

Authorization = Callable[..., dict[str, str]]

ROUTE = "/api/v1/ai/admin/results"
PERMISSION = "results:read"


def stored_agent_run(engine: Engine, symbol: str) -> None:
    with engine.begin() as connection:
        connection.execute(
            text(
                """
                INSERT INTO agent_runs (id, owner_id, symbol, algorithm, content, created_at)
                VALUES (:id, :owner_id, :symbol, 'PPO', CAST(:content AS jsonb), :at)
                """
            ),
            {
                "id": uuid4(),
                "owner_id": uuid4(),
                "symbol": symbol,
                "content": json.dumps({}),
                "at": FIXED_NOW,
            },
        )


def test_the_administration_finds_the_results_of_everyone(
    api: TestClient, authorization: Authorization, database_engine: Engine
) -> None:
    stored_agent_run(database_engine, "KO")
    stored_agent_run(database_engine, "JPM")
    headers = authorization(PERMISSION, role="ADMIN")

    found = api.get(ROUTE, headers=headers).json()
    searched = api.get(ROUTE, params={"query": "ko"}, headers=headers).json()

    assert {item["name"] for item in found} == {"PPO sur KO", "PPO sur JPM"}
    assert found[0]["kindLabel"] == "Agent de trading"
    assert [item["name"] for item in searched] == ["PPO sur KO"]


def test_the_results_are_refused_without_their_permission(
    api: TestClient, authorization: Authorization
) -> None:
    assert api.get(ROUTE, headers=authorization("ai:use", role="ANALYST")).status_code == 403
