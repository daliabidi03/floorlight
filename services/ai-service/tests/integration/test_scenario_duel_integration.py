"""Le duel de bout en bout (EXT-02, ADR-040 D8) : il refuse ce qui n'est pas une crise réelle,
n'apprend que sur le passé de la crise, et joue une seule fois par crise.
"""

from collections.abc import Callable, Iterator
from typing import Any, cast
from uuid import UUID, uuid4

import numpy as np
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from app.domain.scenario_duel import DuelContext, DuelRefusedError, DuelRunNotFoundError
from app.domain.training_data import DailySeries
from app.ml.model_store import MlflowModelStore
from app.services.scenario_duel_repository import ScenarioDuelRepository
from app.services.scenario_duel_service import SCENARIO_DUEL_KIND, ScenarioDuelService
from app.services.sentiment_repository import SentimentRepository
from floorlight_jobs import JobRepository, JobStatus, JobWorker
from tests.integration.conftest import FIXED_NOW, SYNTHETIC_SOURCE, business_days
from tests.integration.test_trend_integration import RecordedEvents

Authorization = Callable[..., dict[str, str]]
ROUTE = "/api/v1/ai/scenario-duels"
SESSIONS = 720
CRISIS_SESSIONS = 30
SHORT_TRAINING = 400
RUN_ID = uuid4()


class Market:
    """720 séances réelles, dont les 30 dernières forment la crise."""

    def __init__(self, source: str = "YAHOO_FINANCE") -> None:
        self.days = business_days(FIXED_NOW.date(), SESSIONS)
        generator = np.random.default_rng(5)
        self.closes = 100 * np.exp(np.cumsum(generator.normal(0, 0.008, SESSIONS)))
        self.source = source
        self.read_sessions: list[int] = []

    def daily_series(self, symbol: str, sessions: int) -> DailySeries:
        self.read_sessions.append(sessions)
        return DailySeries(
            symbol=symbol,
            asset_class="INDEX",
            currency="USD",
            days=self.days,
            closes=[float(value) for value in self.closes],
            volumes=[1_000_000.0] * SESSIONS,
            sources=[self.source] * SESSIONS,
            observed=[True] * SESSIONS,
            source_infos=[SYNTHETIC_SOURCE],
        )

    def duel_context(self, owner_id: UUID, run_id: UUID) -> DuelContext:
        if run_id != RUN_ID:
            raise DuelRunNotFoundError(str(run_id))
        if owner_id.int == 0:
            raise DuelRefusedError("Terminez d'abord la partie.")
        return DuelContext(
            code="crise-essai",
            title="Crise d'essai",
            capital=100_000.0,
            currency="USD",
            first_day=self.days[-CRISIS_SESSIONS],
            last_day=self.days[-1],
            symbol="SPX",
            player_value=103_000.0,
            player_return=0.03,
            reference_value=90_000.0,
            reference_return=-0.10,
        )


@pytest.fixture
def clean_plays(database_engine: Engine) -> Iterator[None]:
    yield
    with database_engine.begin() as connection:
        connection.execute(text("DELETE FROM scenario_agent_plays"))


def play(engine: Engine, store: MlflowModelStore, market: Market, owner: UUID) -> JobStatus:
    jobs = JobRepository(engine)
    service = ScenarioDuelService(
        jobs,
        market,
        market,
        SentimentRepository(engine),
        store,
        ScenarioDuelRepository(engine),
        lambda: FIXED_NOW,
        training_steps=SHORT_TRAINING,
    )
    jobs.enqueue(owner, SCENARIO_DUEL_KIND, {"run_id": str(RUN_ID)}, FIXED_NOW)
    worker = JobWorker(jobs, RecordedEvents(), {SCENARIO_DUEL_KIND: service.run}, lambda: FIXED_NOW)
    finished = worker.run_once()
    assert finished is not None
    return finished.status


def test_the_agent_learns_only_before_the_crisis_and_plays_it_once(
    database_engine: Engine, model_store: MlflowModelStore, clean_plays: None
) -> None:
    market = Market()

    assert play(database_engine, model_store, market, uuid4()) is JobStatus.SUCCEEDED
    assert play(database_engine, model_store, market, uuid4()) is JobStatus.SUCCEEDED

    stored = ScenarioDuelRepository(database_engine).find("crise-essai")
    assert stored is not None
    assert stored["train_last_day"] < market.days[-CRISIS_SESSIONS]
    assert stored["train_last_day"] == market.days[-CRISIS_SESSIONS - 1]
    assert stored["algorithm"] == "PPO"
    assert len(market.read_sessions) == 1


def test_a_synthetic_past_is_refused(
    database_engine: Engine, model_store: MlflowModelStore, clean_plays: None
) -> None:
    assert play(database_engine, model_store, Market("SYNTHETIC"), uuid4()) is JobStatus.FAILED
    assert ScenarioDuelRepository(database_engine).find("crise-essai") is None


@pytest.fixture
def duel_api(integration_app: FastAPI) -> Iterator[TestClient]:
    with TestClient(integration_app) as client:
        client.app.state.market_history = Market()  # type: ignore[attr-defined]
        yield client


def test_the_standings_and_the_debrief_compare_the_same_capital(
    duel_api: TestClient, authorization: Authorization, database_engine: Engine, clean_plays: None
) -> None:
    ScenarioDuelRepository(database_engine).insert(
        "crise-essai",
        {
            "algorithm": "PPO",
            "seed": 7,
            "training_steps": 400,
            "train_last_day": "2026-01-02",
            "total_return": 0.01,
            "max_drawdown": 0.05,
            "trades": 2,
            "exposure": 0.5,
            "changes": [],
        },
        FIXED_NOW,
    )

    answer = duel_api.get(f"{ROUTE}/{RUN_ID}", headers=authorization()).json()

    standings = cast(list[dict[str, Any]], answer["standings"])
    assert [item["name"] for item in standings] == ["Vous", "L'agent PPO", "Investisseur passif"]
    assert standings[1]["finalValue"] == pytest.approx(101_000)
    assert answer["debrief"][0] == "Vous battez L'agent PPO de 2,0 points."
    assert "Simulation éducative" in answer["disclaimer"]


def test_an_unfinished_run_is_refused_with_its_reason(
    duel_api: TestClient, authorization: Authorization
) -> None:
    zero = UUID(int=0)

    answer = duel_api.post(
        ROUTE,
        json={"runId": str(RUN_ID)},
        headers=authorization(subject=str(zero)),
    )

    assert answer.status_code == 422
    assert answer.json()["detail"] == "Terminez d'abord la partie."


def test_a_run_of_someone_else_does_not_exist(
    duel_api: TestClient, authorization: Authorization
) -> None:
    answer = duel_api.post(ROUTE, json={"runId": str(uuid4())}, headers=authorization())

    assert answer.status_code == 404
