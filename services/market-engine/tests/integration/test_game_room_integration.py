"""La Salle des jeux sur une vraie base (EXT-37 à EXT-41, ADR-047).

« Le marché tranquille » finit en gain si l'on garde la répartition de départ : chaque phase finit
exactement sur son mouvement (+3 % puis +2 % pour Lumen, +0,2 % deux fois pour l'obligation), soit
environ +3,2 % ; sa perte maximale depuis le plus haut reste très loin de la contrainte de 15 %.
"""

from collections.abc import Callable, Iterator
from typing import Any
from uuid import UUID, uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text

from app.core.config import Settings
from app.domain.game_room import level_score
from app.main import create_app
from floorlight_auth.testing import TokenFactory
from tests.integration.test_news_unique_links import _migrate

ROUTE = "/api/v1/market/game-room"
SCENARIO_RUNS = "/api/v1/market/scenario-runs"
LEADERBOARD = "/internal/v1/game-room/leaderboard"
SERVICE_TOKEN = "jeton-de-service-de-la-salle-des-jeux"  # noqa: S105 : jeton jetable des tests
FIRST_LEVEL = "marche-tranquille"
SECOND_LEVEL = "la-rumeur"
THIRD_LEVEL = "etude-de-marche"
FIRST_LEVEL_SESSIONS = 20
SESSIONS_PER_CALL = 5
CHAPTER_COUNT = 5
LEVEL_COUNT = 20


@pytest.fixture
def learner(token_factory: TokenFactory) -> Callable[[UUID], dict[str, str]]:
    def header(user: UUID) -> dict[str, str]:
        token = token_factory.issue(
            sub=str(user), roles=["TRADER"], permissions=["academy:learn", "game_room:play"]
        )
        return {"Authorization": f"Bearer {token}"}

    return header


@pytest.fixture
def internal_api(service_settings: Settings) -> Iterator[TestClient]:
    settings = service_settings.model_copy(update={"internal_api_token": SERVICE_TOKEN})
    with TestClient(create_app(settings)) as client:
        yield client


def levels_of(room: dict[str, Any]) -> dict[str, dict[str, Any]]:
    return {level["code"]: level for chapter in room["chapters"] for level in chapter["levels"]}


def play_to_the_end(api: TestClient, headers: dict[str, str], scenario_run_id: str) -> None:
    for _ in range(FIRST_LEVEL_SESSIONS // SESSIONS_PER_CALL):
        response = api.post(
            f"{SCENARIO_RUNS}/{scenario_run_id}/advance",
            json={"sessions": SESSIONS_PER_CALL},
            headers=headers,
        )
        assert response.status_code == 200, response.text


def test_a_new_player_sees_five_chapters_and_only_the_first_level_open(
    api: TestClient, learner: Callable[[UUID], dict[str, str]]
) -> None:
    room = api.get(ROUTE, headers=learner(uuid4())).json()

    assert len(room["chapters"]) == CHAPTER_COUNT
    assert room["levelCount"] == LEVEL_COUNT
    assert room["totalScore"] == 0
    assert room["passedLevels"] == 0
    levels = levels_of(room)
    assert [code for code, level in levels.items() if level["isOpen"]] == [FIRST_LEVEL]
    # Chaque niveau dit sa nature, en toutes lettres
    assert {level["natureLabel"] for level in levels.values()} == {"Fictif", "Simulé", "Réel"}
    assert levels[FIRST_LEVEL]["title"] == "Le marché tranquille"
    assert levels[FIRST_LEVEL]["maxDrawdown"] == pytest.approx(0.15)
    assert room["disclaimer"].startswith("Simulation éducative")
    # Une crise réelle dit où se cotent ses instruments (EXT-26) ; le change n'a pas de place
    assert [place["mic"] for place in levels["dette-2011"]["places"]] == ["XNYS", "XETR", "XCME"]
    assert levels[FIRST_LEVEL]["places"] == []
    # Le briefing (EXT-152) : contexte, objectif, règles, perte permise, ce qu'il faut surveiller
    briefing = levels[FIRST_LEVEL]["briefing"]
    assert briefing["context"] and briefing["objective"]
    assert briefing["allowedLoss"] == pytest.approx(0.15)
    assert any("15" in rule for rule in briefing["rules"])
    assert briefing["watch"][0].startswith("Les actifs : ")
    assert levels["dette-2011"]["briefing"]["isReal"] is True


def test_a_learner_who_does_not_play_cannot_open_the_game_room(
    api: TestClient, token_factory: TokenFactory
) -> None:
    # Le formateur apprend dans l'Académie mais ne joue pas les niveaux (EXT-123, ADR-086)
    token = token_factory.issue(
        sub=str(uuid4()), roles=["INSTRUCTOR"], permissions=["academy:learn", "competition:manage"]
    )
    headers = {"Authorization": f"Bearer {token}"}

    assert api.get(ROUTE, headers=headers).status_code == 403
    assert api.post(f"{ROUTE}/levels/{FIRST_LEVEL}/runs", headers=headers).status_code == 403


def test_a_visitor_reads_the_number_of_levels_without_any_token(api: TestClient) -> None:
    # ADR-063 D4 : l'accueil dit combien de niveaux attendent, sans rien d'un joueur
    response = api.get("/api/v1/market/public/game-room/figures")

    assert response.status_code == 200, response.text
    figures = response.json()
    assert figures["levels"] == LEVEL_COUNT
    assert figures["chapters"] == CHAPTER_COUNT
    assert sum(nature["levels"] for nature in figures["byNature"]) == LEVEL_COUNT
    assert {nature["label"] for nature in figures["byNature"]} == {"Fictif", "Simulé", "Réel"}
    assert "public" in response.headers["cache-control"]


def test_a_locked_or_unknown_level_is_refused(
    api: TestClient, learner: Callable[[UUID], dict[str, str]]
) -> None:
    headers = learner(uuid4())

    locked = api.post(f"{ROUTE}/levels/{THIRD_LEVEL}/runs", headers=headers)
    assert locked.status_code == 422
    assert locked.json()["code"] == "LEVEL_LOCKED"
    unknown = api.post(f"{ROUTE}/levels/inconnu/runs", headers=headers)
    assert unknown.status_code == 404
    assert unknown.json()["code"] == "LEVEL_NOT_FOUND"


def passed_levels_in_outbox(database_url: str, run_id: str) -> list[dict[str, str]]:
    """Les niveaux réussis inscrits pour cette partie dans la boîte d'envoi d'audit (ADR-052 D2)."""
    engine = create_engine(database_url)
    try:
        with engine.connect() as connection:
            return list(
                connection.execute(
                    text(
                        "SELECT details FROM audit_outbox"
                        " WHERE action = 'GAME_LEVEL_PASSED' AND target_id = :run"
                    ),
                    {"run": run_id},
                ).scalars()
            )
    finally:
        engine.dispose()


def test_a_level_is_played_judged_once_and_opens_the_next(
    api: TestClient,
    internal_api: TestClient,
    learner: Callable[[UUID], dict[str, str]],
    database_url: str,
) -> None:
    owner = uuid4()
    headers = learner(owner)
    started = api.post(f"{ROUTE}/levels/{FIRST_LEVEL}/runs", headers=headers)
    assert started.status_code == 201, started.text
    run = started.json()
    assert started.headers["Location"] == f"{ROUTE}/runs/{run['id']}"
    assert run["status"] == "PLAYING"
    assert run["natureLabel"] == "Fictif"
    assert run["drawdownSoFar"] == 0
    assert run["nextLevelCode"] == SECOND_LEVEL
    assert run["happened"] == []

    # Avant la dernière séance : rien n'est jugé
    play_to_the_end(api, headers, run["scenarioRunId"])
    judged = api.get(f"{ROUTE}/runs/{run['id']}", headers=headers).json()

    assert judged["status"] == "PASSED"
    assert judged["finalReturn"] == pytest.approx(0.032, abs=0.003)
    assert judged["maxDrawdown"] < judged["maxDrawdownAllowed"]
    assert judged["drawdownSoFar"] == pytest.approx(judged["maxDrawdown"])
    assert judged["score"] == level_score(judged["finalReturn"], judged["maxDrawdown"])
    # Une phrase par phase, puis la comparaison avec l'investisseur passif
    assert len(judged["happened"]) == 3
    assert judged["happened"][0].startswith("« Des semaines sans histoire »")
    assert judged["better"]
    # Le débriefing (EXT-154) : la leçon et l'origine du scénario, une fois la partie jugée
    assert run["lesson"] is None
    assert judged["lesson"] and judged["inspiration"]

    # Relue, la partie garde son jugement : il n'est rendu qu'une fois
    again = api.get(f"{ROUTE}/runs/{run['id']}", headers=headers).json()
    assert again["finishedAt"] == judged["finishedAt"]
    assert again["score"] == judged["score"]
    # Le niveau réussi part une seule fois vers core-api, qui en prévient le joueur (EXT-53)
    [passed] = passed_levels_in_outbox(database_url, run["id"])
    assert passed["level"] == FIRST_LEVEL
    assert passed["position"] == "1"
    assert passed["score"] == str(judged["score"])
    assert passed["title"] == run["levelTitle"]
    assert passed["nextTitle"]
    assert passed["isTest"] == "false"

    room = api.get(ROUTE, headers=headers).json()
    levels = levels_of(room)
    assert levels[FIRST_LEVEL]["isPassed"] is True
    assert levels[FIRST_LEVEL]["bestScore"] == judged["score"]
    assert levels[FIRST_LEVEL]["attempts"] == 1
    assert levels[SECOND_LEVEL]["isOpen"] is True
    assert levels[THIRD_LEVEL]["isOpen"] is False
    assert room["totalScore"] == judged["score"]
    assert room["passedLevels"] == 1

    board = internal_api.get(
        LEADERBOARD, headers={"Authorization": f"Bearer {SERVICE_TOKEN}"}
    ).json()
    [line] = [line for line in board if line["ownerId"] == str(owner)]
    assert line == {"ownerId": str(owner), "score": judged["score"], "passedLevels": 1}


def test_a_longer_game_has_more_sessions_and_a_clock_that_ends_on_time(
    api: TestClient, learner: Callable[[UUID], dict[str, str]]
) -> None:
    headers = learner(uuid4())
    room = api.get(ROUTE, headers=headers).json()
    base_sessions = levels_of(room)[FIRST_LEVEL]["briefing"]["sessions"]

    run = api.post(
        f"{ROUTE}/levels/{FIRST_LEVEL}/runs", json={"durationMinutes": 30}, headers=headers
    ).json()

    sessions = min(60, base_sessions * 2)
    assert run["durationMinutes"] == 30
    assert run["secondsPerSession"] == pytest.approx(30 * 60 / sessions)
    refused = api.post(
        f"{ROUTE}/levels/{FIRST_LEVEL}/runs", json={"durationMinutes": 45}, headers=headers
    )
    assert refused.status_code == 400


def test_a_run_belongs_to_its_player(
    api: TestClient,
    internal_api: TestClient,
    learner: Callable[[UUID], dict[str, str]],
) -> None:
    run = api.post(f"{ROUTE}/levels/{FIRST_LEVEL}/runs", headers=learner(uuid4())).json()

    stranger = api.get(f"{ROUTE}/runs/{run['id']}", headers=learner(uuid4()))
    assert stranger.status_code == 404
    assert stranger.json()["code"] == "GAME_RUN_NOT_FOUND"
    assert internal_api.get(LEADERBOARD).status_code == 401


def test_the_player_tools_read_only_the_sessions_already_played(
    api: TestClient, learner: Callable[[UUID], dict[str, str]]
) -> None:
    headers = learner(uuid4())
    run = api.post(f"{ROUTE}/levels/{FIRST_LEVEL}/runs", headers=headers).json()
    tools_route = f"{ROUTE}/runs/{run['id']}/tools"

    # Au départ, une seule séance : rien à calibrer, aucune stratégie ne peut décider
    early = api.get(tools_route, params={"asset": "LUMEN"}, headers=headers).json()
    assert early["step"] == 0
    assert [item["isApplicable"] for item in early["projections"]] == [False, False, False]
    assert {item["action"] for item in early["strategies"]} == {"WAIT"}
    assert early["agent"]["isApplicable"] is False

    for _ in range(2):
        api.post(
            f"{SCENARIO_RUNS}/{run['scenarioRunId']}/advance",
            json={"sessions": SESSIONS_PER_CALL},
            headers=headers,
        )
    tools = api.get(tools_route, params={"asset": "LUMEN"}, headers=headers).json()
    played = api.get(f"{SCENARIO_RUNS}/{run['scenarioRunId']}", headers=headers).json()

    # La dernière clôture lue est celle de la séance jouée : la suivante reste inconnue
    assert tools["step"] == played["step"] == 2 * SESSIONS_PER_CALL
    assert tools["lastClose"] == played["sessions"][-1]["closes"]["LUMEN"]
    assert tools["assetName"] == "Actions de la Brasserie Lumen"
    assert tools["horizon"] == 5
    gbm = tools["projections"][0]
    assert gbm["isApplicable"] is True
    assert gbm["low"] < gbm["median"] < gbm["high"]
    assert tools["agent"]["isApplicable"] is True
    assert isinstance(tools["agent"]["shouldInvest"], bool)
    # Relu à la même séance, l'avis ne change pas
    assert api.get(tools_route, params={"asset": "LUMEN"}, headers=headers).json() == tools

    unknown = api.get(tools_route, params={"asset": "AAPL"}, headers=headers)
    assert unknown.status_code == 422
    assert unknown.json()["code"] == "UNKNOWN_ASSET"


def test_rolling_back_the_game_room_removes_the_runs_of_its_scenarios(
    api: TestClient, learner: Callable[[UUID], dict[str, str]], database_url: str
) -> None:
    # Une partie de niveau, donc une partie de scénario sur un scénario de la migration 0048
    api.post(f"{ROUTE}/levels/{FIRST_LEVEL}/runs", headers=learner(uuid4()))

    # Revenir à 0047 retire ces scénarios et leurs parties, puis tout revient à l'identique
    _migrate(database_url, "0047")
    try:
        engine = create_engine(database_url)
        with engine.connect() as connection:
            left = connection.execute(
                text("SELECT count(*) FROM scenario_runs WHERE scenario_code = :code"),
                {"code": FIRST_LEVEL},
            ).scalar_one()
        engine.dispose()
        assert left == 0
    finally:
        _migrate(database_url, "head")
