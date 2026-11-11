"""Scénarios de marché sur une vraie base (FOR-05 ; ADR-025) : une partie du krach, de bout en bout.

Le krach dure 20 séances (8 + 3 + 9). La répartition de départ (60 % actions, 30 % obligations,
10 % or de 100 000) est achetée à 100 : 600, 300 et 100 unités, aucune liquidité.
"""

import json
from collections.abc import Callable, Iterator
from datetime import date
from decimal import Decimal
from pathlib import Path
from typing import Any
from uuid import UUID, uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from app.domain.synthetic_history import business_days_before
from app.services.candle_repository import CandleRepository
from app.services.history_service import ensure_history
from floorlight_auth.testing import TokenFactory
from tests.integration.test_backtests_integration import candles

ROUTE = "/api/v1/market/scenario-runs"
GAME_FILE = Path(__file__).parents[2] / "alembic" / "data" / "salle_des_jeux.json"
GAME_SCENARIO_CODES = [
    scenario["code"] for scenario in json.loads(GAME_FILE.read_text(encoding="utf-8"))["scenarios"]
]
KRACH_SESSIONS = 20


@pytest.fixture
def learner(token_factory: TokenFactory) -> Callable[..., dict[str, str]]:
    def header(user: UUID, permissions: tuple[str, ...] = ("academy:learn",)) -> dict[str, str]:
        token = token_factory.issue(sub=str(user), roles=["TRADER"], permissions=list(permissions))
        return {"Authorization": f"Bearer {token}"}

    return header


@pytest.fixture
def archived_bubble(database_engine: Engine) -> Iterator[None]:
    with database_engine.begin() as connection:
        connection.execute(
            text("UPDATE market_scenarios SET is_archived = true WHERE code = 'bulle'")
        )
    yield
    with database_engine.begin() as connection:
        connection.execute(
            text("UPDATE market_scenarios SET is_archived = false WHERE code = 'bulle'")
        )


def start(api: TestClient, headers: dict[str, str], code: str = "krach") -> Any:
    response = api.post(ROUTE, json={"scenarioCode": code}, headers=headers)
    assert response.status_code == 201, response.text
    return response.json()


def test_five_scenarios_and_three_real_crises_are_playable(
    api: TestClient, learner: Callable[..., dict[str, str]]
) -> None:
    listed = api.get("/api/v1/market/scenarios", headers=learner(uuid4())).json()

    assert [item["code"] for item in listed[:8]] == [
        "crise-2008",
        "covid-2020",
        "taux-2022",
        "krach",
        "hausse-des-taux",
        "bulle",
        "flash-crash",
        "crise-de-liquidite",
    ]
    # Puis ceux de la Salle des jeux (EXT-37, EXT-38), dans l'ordre de leur fichier
    assert [item["code"] for item in listed[8:]] == GAME_SCENARIO_CODES
    krach = listed[3]
    assert krach["sessionCount"] == KRACH_SESSIONS
    assert krach["objective"]["kind"] == "MAX_DRAWDOWN"
    assert krach["objective"]["text"] == "Ne jamais perdre plus de 10\u00a0% depuis le plus haut."
    assert "lesson" not in krach
    assert "phases" not in krach


def test_a_krach_is_played_to_its_debrief(
    api: TestClient, learner: Callable[..., dict[str, str]]
) -> None:
    owner = uuid4()
    headers = learner(owner)
    run = start(api, headers)

    # Au départ : la séance 0 seule, aucune phase révélée, la répartition achetée à 100
    assert run["step"] == 0
    assert run["status"] == "IN_PROGRESS"
    assert len(run["sessions"]) == 1
    assert run["phases"] == []
    assert run["debrief"] is None
    assert {item["asset"]: item["quantity"] for item in run["positions"]} == {
        "ACTIONS": "600",
        "OBLIGATIONS": "300",
        "OR": "100",
        "EURUSD": "0",
    }
    assert Decimal(run["value"]) == Decimal(100_000)

    run_id = run["id"]
    sold = api.post(
        f"{ROUTE}/{run_id}/orders",
        json={"asset": "ACTIONS", "side": "SELL", "quantity": 200},
        headers=headers,
    ).json()
    assert sold["pending"] == [{"asset": "ACTIONS", "side": "SELL", "quantity": "200"}]

    played = api.post(f"{ROUTE}/{run_id}/advance", json={"sessions": 1}, headers=headers).json()
    # Exécuté à l'ouverture de la séance 1, au cours de la veille (100), fourchette déduite
    [sale] = played["trades"]
    assert sale["session"] == 1
    assert Decimal(sale["price"]) < Decimal(100)
    assert played["pending"] == []
    assert len(played["sessions"]) == 2
    # La première phase est commencée : sa nouvelle est révélée, pas les suivantes
    assert [phase["title"] for phase in played["phases"]] == ["Un marché nerveux"]

    for _ in range(4):
        played = api.post(f"{ROUTE}/{run_id}/advance", json={"sessions": 5}, headers=headers).json()
    assert played["step"] == KRACH_SESSIONS
    assert played["status"] == "FINISHED"
    debrief = played["debrief"]
    assert [phase["title"] for phase in debrief["phases"]] == [
        "Un marché nerveux",
        "La semaine noire",
        "Le rebond hésitant",
    ]
    # Chaque phase finit exactement sur son mouvement : -22 % pendant la semaine noire
    assert debrief["phases"][1]["moves"]["ACTIONS"] == pytest.approx(-0.22, abs=1e-3)
    assert debrief["lesson"].startswith("Un krach arrive sans prévenir")
    assert debrief["referenceReturn"] == pytest.approx(-0.08, abs=0.005)
    assert isinstance(debrief["isObjectiveMet"], bool)

    summaries = api.get(ROUTE, headers=headers).json()
    assert [(item["id"], item["status"]) for item in summaries] == [(run_id, "FINISHED")]
    assert summaries[0]["sessionCount"] == KRACH_SESSIONS


def test_moves_are_checked(api: TestClient, learner: Callable[..., dict[str, str]]) -> None:
    owner = uuid4()
    headers = learner(owner)
    run_id = start(api, headers, "flash-crash")["id"]

    oversold = api.post(
        f"{ROUTE}/{run_id}/orders",
        json={"asset": "ACTIONS", "side": "SELL", "quantity": 701},
        headers=headers,
    )
    assert oversold.status_code == 422
    assert oversold.json()["code"] == "INVALID_MOVE"
    assert (
        api.post(f"{ROUTE}/{run_id}/advance", json={"sessions": 6}, headers=headers).status_code
        == 400
    )
    # La partie d'un autre n'existe pas pour lui
    other = learner(uuid4())
    assert api.get(f"{ROUTE}/{run_id}", headers=other).status_code == 404
    assert (
        api.post(f"{ROUTE}/{run_id}/advance", json={"sessions": 1}, headers=other).status_code
        == 404
    )
    cancelled = api.post(
        f"{ROUTE}/{run_id}/orders",
        json={"asset": "OR", "side": "SELL", "quantity": 10},
        headers=headers,
    )
    assert cancelled.status_code == 200
    assert api.delete(f"{ROUTE}/{run_id}/orders", headers=headers).json()["pending"] == []


@pytest.mark.usefixtures("archived_bubble")
def test_an_archived_scenario_is_not_started(
    api: TestClient, learner: Callable[..., dict[str, str]]
) -> None:
    headers = learner(uuid4())
    listed = api.get("/api/v1/market/scenarios", headers=headers).json()
    assert "bulle" not in [item["code"] for item in listed]
    assert api.post(ROUTE, json={"scenarioCode": "bulle"}, headers=headers).status_code == 404


def test_scenarios_belong_to_the_academy(
    api: TestClient, learner: Callable[..., dict[str, str]]
) -> None:
    headers = learner(uuid4(), permissions=("market:read",))
    assert api.get("/api/v1/market/scenarios", headers=headers).status_code == 403
    assert api.post(ROUTE, json={"scenarioCode": "krach"}, headers=headers).status_code == 403


def test_a_crisis_refuses_to_replay_on_a_synthetic_history(
    api: TestClient, learner: Callable[..., dict[str, str]]
) -> None:
    """La base de test ne porte que des séances synthétiques récentes : rien ne remplace le réel."""
    answer = api.post(
        "/api/v1/market/scenario-runs",
        json={"scenarioCode": "crise-2008"},
        headers=learner(uuid4()),
    )

    assert answer.status_code == 422
    assert answer.json()["code"] == "HISTORY_UNAVAILABLE"


def test_a_crisis_is_listed_with_its_real_period(
    api: TestClient, learner: Callable[..., dict[str, str]]
) -> None:
    scenarios = api.get("/api/v1/market/scenarios", headers=learner(uuid4())).json()

    crisis = next(item for item in scenarios if item["code"] == "covid-2020")
    assert crisis["history"] == {"firstDay": "2020-02-19", "lastDay": "2020-04-30"}
    assert next(item for item in scenarios if item["code"] == "krach")["history"] is None


def test_a_crisis_is_replayed_with_its_real_closes(
    api: TestClient, learner: Callable[..., dict[str, str]], database_engine: Engine
) -> None:
    """Quatre actifs et 41 séances depuis le 16/08/2022 : la base, puis 40 séances jouées."""
    repository = CandleRepository(database_engine)
    days = sorted(
        day for day in business_days_before(date(2022, 10, 13), 60) if day >= date(2022, 8, 16)
    )
    closes = [Decimal(200 + index) for index in range(len(days))]
    session_count = 40
    days = days[: session_count + 1]
    closes = closes[: session_count + 1]
    symbols = ("SPX", "KO", "GC", "EURUSD")
    for symbol in symbols:
        repository.replace_history(symbol, candles(days, closes), "YAHOO_FINANCE")
    try:
        started = api.post(
            "/api/v1/market/scenario-runs",
            json={"scenarioCode": "taux-2022"},
            headers=learner(uuid4()),
        )
    finally:
        for symbol in symbols:
            repository.replace_history(symbol, [], "SYNTHETIC")
        ensure_history(database_engine, date(2026, 10, 27))

    assert started.status_code == 201, started.text
    run = started.json()
    assert run["scenario"]["history"] == {"firstDay": "2022-08-16", "lastDay": "2022-10-12"}


def test_the_candles_of_a_generated_run_frame_its_closes_and_stop_at_the_played_session(
    api: TestClient, learner: Callable[..., dict[str, str]]
) -> None:
    owner = uuid4()
    run = start(api, learner(owner))
    played = api.post(
        f"{ROUTE}/{run['id']}/advance", json={"sessions": 3}, headers=learner(owner)
    ).json()

    body = api.get(f"{ROUTE}/{run['id']}/candles", headers=learner(owner)).json()
    stranger = api.get(f"{ROUTE}/{run['id']}/candles", headers=learner(uuid4()))

    assert body["isReal"] is False and "pont brownien" in body["method"]
    # La phase révélée dit pourquoi les prix bougent (migration 0052)
    assert played["phases"][0]["why"].startswith("Des écarts quotidiens")
    assert [item["session"] for item in body["sessions"]] == [1, 2, 3]
    for item in body["sessions"]:
        closes = played["sessions"][item["session"]]["closes"]
        previous = played["sessions"][item["session"] - 1]["closes"]
        assert item["day"] is None
        for code, candle in item["candles"].items():
            assert Decimal(candle["close"]) == Decimal(closes[code])
            assert Decimal(candle["open"]) == Decimal(previous[code])
            assert Decimal(candle["low"]) <= Decimal(candle["open"]) <= Decimal(candle["high"])
    assert stranger.status_code == 404


def test_a_real_crisis_shows_its_real_candles_rebased_like_its_closes(
    api: TestClient, learner: Callable[..., dict[str, str]], database_engine: Engine
) -> None:
    """Clôtures 200, 201, 202… : la séance 1 s'ouvre à 200 et ferme à 201, soit 100 et 100,50."""
    repository = CandleRepository(database_engine)
    days = sorted(
        day for day in business_days_before(date(2022, 10, 13), 60) if day >= date(2022, 8, 16)
    )[:41]
    closes = [Decimal(200 + index) for index in range(len(days))]
    symbols = ("SPX", "KO", "GC", "EURUSD")
    owner = uuid4()
    for symbol in symbols:
        repository.replace_history(symbol, candles(days, closes), "YAHOO_FINANCE")
    try:
        run = start(api, learner(owner), "taux-2022")
        api.post(f"{ROUTE}/{run['id']}/advance", json={"sessions": 2}, headers=learner(owner))
        body = api.get(f"{ROUTE}/{run['id']}/candles", headers=learner(owner)).json()
    finally:
        for symbol in symbols:
            repository.replace_history(symbol, [], "SYNTHETIC")
        ensure_history(database_engine, date(2026, 10, 27))

    assert body["isReal"] is True
    first = body["sessions"][0]
    assert first["day"] == days[1].isoformat()
    assert first["candles"]["KO"] == {
        "open": "100.00",
        "high": "100.50",
        "low": "100.00",
        "close": "100.50",
    }
    assert len(body["sessions"]) == 2
