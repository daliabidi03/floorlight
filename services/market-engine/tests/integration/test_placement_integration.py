"""Le test de niveau sur une vraie base (EXT-249) : le départ ouvre des niveaux, n'efface rien."""

from collections.abc import Callable
from datetime import datetime
from typing import Any
from uuid import UUID, uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from app.domain.placement_questions import PLACEMENT_QUESTIONS
from floorlight_auth.testing import TokenFactory
from tests.integration.test_game_room_integration import FIRST_LEVEL, play_to_the_end

ROUTE = "/api/v1/market/game-room"
PLACEMENT = f"{ROUTE}/placement"
ANSWERS = {question.code: question for question in PLACEMENT_QUESTIONS}
CHAPTER_THREE_START = "hausse-des-taux-2022"

Headers = dict[str, str]


@pytest.fixture
def player(token_factory: TokenFactory) -> Callable[[UUID], Headers]:
    def header(user: UUID) -> Headers:
        token = token_factory.issue(
            sub=str(user), roles=["TRADER"], permissions=["academy:learn", "game_room:play"]
        )
        return {"Authorization": f"Bearer {token}"}

    return header


def answer_up_to(api: TestClient, headers: Headers, chapter: int) -> dict[str, Any]:
    """Tout juste jusqu'au bloc de ce chapitre, « Je ne sais pas » ensuite."""
    questions = api.get(PLACEMENT, headers=headers).json()["questions"]
    return {
        "answers": [
            {
                "questionCode": question["code"],
                "choice": (
                    ANSWERS[question["code"]].answer_index
                    if ANSWERS[question["code"]].chapter <= chapter
                    else None
                ),
            }
            for question in questions
        ]
    }


def open_levels(api: TestClient, headers: Headers) -> list[int]:
    room = api.get(ROUTE, headers=headers).json()
    return [
        level["position"]
        for chapter in room["chapters"]
        for level in chapter["levels"]
        if level["isOpen"]
    ]


def yesterday(engine: Engine, owner: UUID) -> None:
    with engine.begin() as connection:
        connection.execute(
            text(
                "UPDATE game_placements SET taken_at = taken_at - interval '2 days' "
                "WHERE owner_id = :owner"
            ),
            {"owner": owner},
        )


def test_the_questions_never_carry_their_answers(
    api: TestClient, player: Callable[[UUID], Headers]
) -> None:
    test = api.get(PLACEMENT, headers=player(uuid4())).json()

    assert len(test["questions"]) == 16
    assert set(test["questions"][0]) == {"code", "prompt", "choices"}
    assert test["placement"] is None
    assert test["nextAttemptAt"] is None


def test_the_result_opens_the_levels_up_to_the_start_without_any_score(
    api: TestClient, player: Callable[[UUID], Headers]
) -> None:
    headers = player(uuid4())
    assert open_levels(api, headers) == [1]

    response = api.post(PLACEMENT, json=answer_up_to(api, headers, 2), headers=headers)

    assert response.status_code == 201, response.text
    result = response.json()
    assert result["correctCount"] == 8
    assert [block["isValidated"] for block in result["blocks"]] == [True, True, False, False]
    assert result["attemptChapter"] == 3
    assert result["placement"]["startLevelCode"] == CHAPTER_THREE_START
    assert all(answer["explanation"] for answer in result["answers"])
    assert open_levels(api, headers) == list(range(1, 9))
    room = api.get(ROUTE, headers=headers).json()
    assert room["placement"] == result["placement"]
    assert room["passedLevels"] == room["totalScore"] == 0


def test_the_start_level_is_played_at_once_and_the_next_one_waits(
    api: TestClient, player: Callable[[UUID], Headers]
) -> None:
    headers = player(uuid4())
    api.post(PLACEMENT, json=answer_up_to(api, headers, 1), headers=headers)

    started = api.post(f"{ROUTE}/levels/la-bulle/runs", headers=headers)
    assert started.status_code == 201, started.text
    locked = api.post(f"{ROUTE}/levels/panique-bancaire/runs", headers=headers)
    assert locked.json()["code"] == "LEVEL_LOCKED"


def test_a_player_who_already_passed_a_level_keeps_everything(
    api: TestClient, player: Callable[[UUID], Headers]
) -> None:
    headers = player(uuid4())
    run = api.post(f"{ROUTE}/levels/{FIRST_LEVEL}/runs", headers=headers).json()
    play_to_the_end(api, headers, run["scenarioRunId"])
    assert api.get(f"{ROUTE}/runs/{run['id']}", headers=headers).json()["status"] == "PASSED"
    before = api.get(ROUTE, headers=headers).json()

    # Aucune bonne réponse : le test donne le niveau 1, le niveau 2 déjà gagné reste ouvert
    api.post(PLACEMENT, json=answer_up_to(api, headers, 0), headers=headers)

    after = api.get(ROUTE, headers=headers).json()
    assert after["placement"]["startLevelPosition"] == 1
    assert after["chapters"] == before["chapters"]
    assert after["totalScore"] == before["totalScore"] > 0
    assert open_levels(api, headers) == [1, 2]


def test_a_lower_second_result_never_lowers_the_start(
    api: TestClient, player: Callable[[UUID], Headers], database_engine: Engine
) -> None:
    owner = uuid4()
    headers = player(owner)
    api.post(PLACEMENT, json=answer_up_to(api, headers, 2), headers=headers)

    waiting = api.get(PLACEMENT, headers=headers).json()
    assert waiting["questions"] == []
    assert datetime.fromisoformat(waiting["nextAttemptAt"])
    any_answer = {"answers": [{"questionCode": "une-action", "choice": 1}]}
    too_soon = api.post(PLACEMENT, json=any_answer, headers=headers)
    assert (too_soon.status_code, too_soon.json()["code"]) == (422, "PLACEMENT_TOO_SOON")

    yesterday(database_engine, owner)
    second = api.post(PLACEMENT, json=answer_up_to(api, headers, 0), headers=headers).json()
    assert second["attemptChapter"] == 1
    assert second["placement"]["startLevelCode"] == CHAPTER_THREE_START
    assert open_levels(api, headers) == list(range(1, 9))


def test_answers_from_another_test_are_refused(
    api: TestClient, player: Callable[[UUID], Headers]
) -> None:
    headers = player(uuid4())
    body = answer_up_to(api, headers, 4)

    missing = api.post(PLACEMENT, json={"answers": body["answers"][1:]}, headers=headers)
    assert (missing.status_code, missing.json()["code"]) == (422, "PLACEMENT_ANSWERS")
    twice = {"answers": [*body["answers"], body["answers"][0]]}
    assert api.post(PLACEMENT, json=twice, headers=headers).status_code == 422
    body["answers"][0]["choice"] = 9
    assert api.post(PLACEMENT, json=body, headers=headers).status_code == 400
    assert api.get(PLACEMENT, headers=headers).json()["placement"] is None


def test_the_administrator_reset_forgets_the_start_and_allows_a_new_test(
    api: TestClient, player: Callable[[UUID], Headers], token_factory: TokenFactory
) -> None:
    owner = uuid4()
    headers = player(owner)
    api.post(PLACEMENT, json=answer_up_to(api, headers, 4), headers=headers)
    assert open_levels(api, headers) == list(range(1, 19))
    token = token_factory.issue(
        sub=str(uuid4()), roles=["ADMIN"], permissions=["game_room:manage", "game_room:play"]
    )

    reset = api.post(
        f"/api/v1/market/admin/game-room/players/{owner}/progress-resets",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert reset.status_code == 200, reset.text
    assert open_levels(api, headers) == [1]
    test = api.get(PLACEMENT, headers=headers).json()
    assert len(test["questions"]) == 16
    assert test["placement"] is None


def test_only_players_take_the_test(api: TestClient, token_factory: TokenFactory) -> None:
    token = token_factory.issue(
        sub=str(uuid4()), roles=["INSTRUCTOR"], permissions=["academy:learn"]
    )
    headers = {"Authorization": f"Bearer {token}"}
    assert api.get(PLACEMENT, headers=headers).status_code == 403
