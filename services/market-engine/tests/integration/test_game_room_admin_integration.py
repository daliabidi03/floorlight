"""La Salle des jeux côté administration, sur une vraie base (EXT-47 à EXT-49, ADR-050).

Les réglages d'un niveau sont communs à toute la base de test : chaque test qui en change les
rétablit à la fin, pour ne pas changer les autres.
"""

from collections.abc import Callable, Iterator
from typing import Any
from uuid import UUID, uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text

from app.core.config import Settings
from app.main import create_app
from floorlight_auth.testing import TokenFactory
from tests.integration.test_game_room_integration import (
    FIRST_LEVEL,
    LEVEL_COUNT,
    ROUTE,
    SECOND_LEVEL,
    THIRD_LEVEL,
    levels_of,
    play_to_the_end,
)

ADMIN = "/api/v1/market/admin/game-room"
SCENARIO_RUNS = "/api/v1/market/scenario-runs"
INTERNAL = "/internal/v1/game-room"
SERVICE_TOKEN = "jeton-de-service-du-suivi-des-joueurs"  # noqa: S105 : jeton jetable des tests
REAL_LEVEL = "dette-2011"
FIRST_LEVEL_DEFAULTS = {"isEnabled": True, "maxDrawdown": 0.15}

Headers = Callable[[UUID], dict[str, str]]


@pytest.fixture
def learner(token_factory: TokenFactory) -> Headers:
    def header(user: UUID) -> dict[str, str]:
        token = token_factory.issue(
            sub=str(user), roles=["TRADER"], permissions=["academy:learn", "game_room:play"]
        )
        return {"Authorization": f"Bearer {token}"}

    return header


@pytest.fixture
def administrator(token_factory: TokenFactory) -> Headers:
    def header(user: UUID) -> dict[str, str]:
        token = token_factory.issue(
            sub=str(user),
            roles=["ADMIN"],
            permissions=["academy:learn", "game_room:play", "game_room:manage"],
        )
        return {"Authorization": f"Bearer {token}"}

    return header


@pytest.fixture
def internal_api(service_settings: Settings) -> Iterator[TestClient]:
    settings = service_settings.model_copy(update={"internal_api_token": SERVICE_TOKEN})
    with TestClient(create_app(settings)) as client:
        yield client


@pytest.fixture
def restored_first_level(api: TestClient, administrator: Headers) -> Iterator[None]:
    yield
    restored = api.put(
        f"{ADMIN}/levels/{FIRST_LEVEL}", json=FIRST_LEVEL_DEFAULTS, headers=administrator(uuid4())
    )
    assert restored.status_code == 200, restored.text


def internal(api: TestClient, path: str) -> Any:
    response = api.get(f"{INTERNAL}{path}", headers={"Authorization": f"Bearer {SERVICE_TOKEN}"})
    assert response.status_code == 200, response.text
    return response.json()


def summary_of(internal_api: TestClient, player: UUID) -> dict[str, Any] | None:
    found = [line for line in internal(internal_api, "/players") if line["playerId"] == str(player)]
    return found[0] if found else None


def pass_first_level(api: TestClient, headers: dict[str, str]) -> dict[str, Any]:
    started = api.post(f"{ROUTE}/levels/{FIRST_LEVEL}/runs", headers=headers)
    assert started.status_code == 201, started.text
    run = started.json()
    play_to_the_end(api, headers, run["scenarioRunId"])
    judged: dict[str, Any] = api.get(f"{ROUTE}/runs/{run['id']}", headers=headers).json()
    assert judged["status"] == "PASSED"
    return judged


def audit_actions(database_url: str, target: str) -> list[str]:
    engine = create_engine(database_url)
    try:
        with engine.connect() as connection:
            return list(
                connection.execute(
                    text(
                        "SELECT action FROM audit_outbox WHERE target_id = :target "
                        "ORDER BY occurred_at, action"
                    ),
                    {"target": target},
                ).scalars()
            )
    finally:
        engine.dispose()


def test_an_administrator_tests_every_level_without_ever_being_ranked(
    api: TestClient, internal_api: TestClient, administrator: Headers
) -> None:
    admin = uuid4()
    headers = administrator(admin)

    room = api.get(ROUTE, headers=headers).json()
    assert room["isTester"] is True
    assert sum(1 for level in levels_of(room).values() if level["isOpen"]) == LEVEL_COUNT
    # Un niveau du dernier chapitre s'ouvre aussitôt, pour tester
    assert api.post(f"{ROUTE}/levels/{THIRD_LEVEL}/runs", headers=headers).status_code == 201

    pass_first_level(api, headers)
    board = internal(internal_api, "/leaderboard")
    assert all(line["ownerId"] != str(admin) for line in board)
    assert summary_of(internal_api, admin) is None


def test_a_level_is_opened_then_closed_for_one_player_only(
    api: TestClient, learner: Headers, administrator: Headers, database_url: str
) -> None:
    player, other = uuid4(), uuid4()
    admin = administrator(uuid4())

    opened = api.put(
        f"{ADMIN}/players/{player}/levels/{THIRD_LEVEL}/access",
        json={"isOpen": True},
        headers=admin,
    )
    assert opened.status_code == 200, opened.text
    [third] = [level for level in opened.json()["levels"] if level["code"] == THIRD_LEVEL]
    assert (third["isOpen"], third["access"]) == (True, True)
    assert (
        api.post(f"{ROUTE}/levels/{THIRD_LEVEL}/runs", headers=learner(player)).status_code == 201
    )
    # Un autre joueur n'en voit rien
    assert levels_of(api.get(ROUTE, headers=learner(other)).json())[THIRD_LEVEL]["isOpen"] is False

    closed = api.put(
        f"{ADMIN}/players/{player}/levels/{FIRST_LEVEL}/access",
        json={"isOpen": False},
        headers=admin,
    )
    assert closed.status_code == 200
    refused = api.post(f"{ROUTE}/levels/{FIRST_LEVEL}/runs", headers=learner(player))
    assert (refused.status_code, refused.json()["code"]) == (422, "LEVEL_LOCKED")

    back = api.put(
        f"{ADMIN}/players/{player}/levels/{FIRST_LEVEL}/access",
        json={"isOpen": None},
        headers=admin,
    )
    [first] = [level for level in back.json()["levels"] if level["code"] == FIRST_LEVEL]
    assert (first["isOpen"], first["access"]) == (True, None)
    assert audit_actions(database_url, str(player)) == ["GAME_LEVEL_ACCESS_CHANGED"] * 3


def test_a_reset_starts_the_player_over_without_deleting_a_run(
    api: TestClient,
    internal_api: TestClient,
    learner: Headers,
    administrator: Headers,
    database_url: str,
) -> None:
    player = uuid4()
    judged = pass_first_level(api, learner(player))
    before = summary_of(internal_api, player)
    assert before is not None
    assert (before["attempts"], before["passedLevels"]) == (1, 1)
    assert before["totalScore"] == judged["score"]
    assert before["highestPassedLevel"] == FIRST_LEVEL
    assert before["timeSpentSeconds"] >= 0
    assert before["lastActivityAt"] is not None

    reset = api.post(f"{ADMIN}/players/{player}/progress-resets", headers=administrator(uuid4()))
    assert reset.status_code == 200, reset.text
    assert reset.json()["totalScore"] == 0
    assert reset.json()["progressResetAt"] is not None

    room = levels_of(api.get(ROUTE, headers=learner(player)).json())
    assert (room[FIRST_LEVEL]["isPassed"], room[SECOND_LEVEL]["isOpen"]) == (False, False)
    after = summary_of(internal_api, player)
    assert after is not None
    assert (after["attempts"], after["totalScore"], after["highestPassedLevel"]) == (0, 0, None)
    assert all(line["ownerId"] != str(player) for line in internal(internal_api, "/leaderboard"))
    # La partie d'avant reste en base : rien n'est effacé
    engine = create_engine(database_url)
    with engine.connect() as connection:
        kept = connection.execute(
            text("SELECT count(*) FROM game_runs WHERE owner_id = :owner"), {"owner": player}
        ).scalar_one()
    engine.dispose()
    assert kept == 1
    assert audit_actions(database_url, str(player)) == ["GAME_PROGRESS_RESET"]


@pytest.mark.usefixtures("restored_first_level")
def test_a_level_plays_with_its_own_capital_duration_and_allowed_loss(
    api: TestClient, learner: Headers, administrator: Headers, database_url: str
) -> None:
    admin = administrator(uuid4())
    settings = {"isEnabled": True, "maxDrawdown": 0.2, "capital": "50000", "sessionCount": 10}

    updated = api.put(f"{ADMIN}/levels/{FIRST_LEVEL}", json=settings, headers=admin)
    assert updated.status_code == 200, updated.text
    level = updated.json()
    assert (level["capital"], level["sessionCount"], level["maxDrawdown"]) == ("50000.00", 10, 0.2)
    assert level["scenarioSessionCount"] == 20
    assert level["isDurationFixed"] is False

    headers = learner(uuid4())
    run = api.post(f"{ROUTE}/levels/{FIRST_LEVEL}/runs", headers=headers).json()
    assert run["maxDrawdownAllowed"] == pytest.approx(0.2)
    scenario_run = api.get(f"{SCENARIO_RUNS}/{run['scenarioRunId']}", headers=headers).json()
    assert scenario_run["sessionCount"] == 10
    assert scenario_run["scenario"]["capital"] == "50000.00"
    assert "GAME_LEVEL_UPDATED" in audit_actions(database_url, FIRST_LEVEL)


@pytest.mark.usefixtures("restored_first_level")
def test_a_disabled_level_is_closed_to_every_player_but_not_to_the_tester(
    api: TestClient, learner: Headers, administrator: Headers, database_url: str
) -> None:
    disabled = api.put(
        f"{ADMIN}/levels/{FIRST_LEVEL}",
        json={**FIRST_LEVEL_DEFAULTS, "isEnabled": False},
        headers=administrator(uuid4()),
    )
    assert disabled.status_code == 200, disabled.text

    headers = learner(uuid4())
    first = levels_of(api.get(ROUTE, headers=headers).json())[FIRST_LEVEL]
    assert (first["isOpen"], first["isEnabled"]) == (False, False)
    refused = api.post(f"{ROUTE}/levels/{FIRST_LEVEL}/runs", headers=headers)
    assert (refused.status_code, refused.json()["code"]) == (422, "LEVEL_DISABLED")
    tester = administrator(uuid4())
    assert api.post(f"{ROUTE}/levels/{FIRST_LEVEL}/runs", headers=tester).status_code == 201
    # Le réglage et la désactivation sont écrits ensemble, avec le réglage
    assert {"GAME_LEVEL_UPDATED", "GAME_LEVEL_DISABLED"} <= set(
        audit_actions(database_url, FIRST_LEVEL)
    )


def test_the_server_refuses_what_a_level_cannot_be(
    api: TestClient, learner: Headers, administrator: Headers
) -> None:
    admin = administrator(uuid4())
    real = api.put(
        f"{ADMIN}/levels/{REAL_LEVEL}",
        json={"isEnabled": True, "maxDrawdown": 0.12, "sessionCount": 30},
        headers=admin,
    )
    assert (real.status_code, real.json()["code"]) == (422, "REAL_LEVEL_DURATION")
    too_risky = api.put(
        f"{ADMIN}/levels/{FIRST_LEVEL}", json={"isEnabled": True, "maxDrawdown": 0.8}, headers=admin
    )
    assert too_risky.status_code == 400
    unknown = api.put(f"{ADMIN}/levels/inconnu", json=FIRST_LEVEL_DEFAULTS, headers=admin)
    assert unknown.status_code == 404
    # Un joueur n'administre rien
    player = learner(uuid4())
    assert api.get(f"{ADMIN}/levels", headers=player).status_code == 403
    assert api.post(f"{ADMIN}/players/{uuid4()}/progress-resets", headers=player).status_code == 403


def test_every_level_is_listed_with_its_players_and_passes(
    api: TestClient, learner: Headers, administrator: Headers
) -> None:
    pass_first_level(api, learner(uuid4()))
    levels = {
        level["code"]: level
        for level in api.get(f"{ADMIN}/levels", headers=administrator(uuid4())).json()
    }

    assert len(levels) == LEVEL_COUNT
    assert levels[FIRST_LEVEL]["passes"] >= 1
    assert levels[FIRST_LEVEL]["players"] >= levels[FIRST_LEVEL]["passes"]
    assert levels[REAL_LEVEL]["isDurationFixed"] is True
    assert levels[REAL_LEVEL]["natureLabel"] == "Réel"
