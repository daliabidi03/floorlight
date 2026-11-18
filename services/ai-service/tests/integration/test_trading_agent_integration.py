"""L'agent de bout en bout : demande, job, résultat figé, avis de l'utilisateur (IA-AGT-01 à 04)."""

from collections.abc import Callable, Iterator
from datetime import timedelta
from typing import Any, cast
from uuid import uuid4

import numpy as np
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import Engine

from app.api.dependencies import get_market_history
from app.domain.training_data import DailySeries, SeriesNotFoundError
from app.ml.model_store import MlflowModelStore
from app.services.sentiment_repository import SentimentRepository
from app.services.trading_agent_repository import TradingAgentRepository
from app.services.trading_agent_service import AGENT_TRAINING_KIND, TradingAgentService
from floorlight_jobs import JobRepository, JobStatus, JobWorker
from tests.integration.conftest import FIXED_NOW, SYNTHETIC_SOURCE, business_days
from tests.integration.test_trend_integration import RecordedEvents

Authorization = Callable[..., dict[str, str]]
ROUTE = "/api/v1/ai/agent-runs"
SESSIONS = 720
SHORT_TRAINING = 400


class Series:
    """Un marché qui monte puis baisse, et un indice non négociable."""

    def __init__(self) -> None:
        self.days = business_days(FIXED_NOW.date() - timedelta(days=1), SESSIONS)
        generator = np.random.default_rng(5)
        cycle = 0.002 * np.sin(np.arange(SESSIONS) / 40)
        self.closes = 100 * np.exp(np.cumsum(cycle + generator.normal(0, 0.008, SESSIONS)))

    def daily_series(self, symbol: str, sessions: int) -> DailySeries:
        if symbol not in {"KO", "SPX"}:
            raise SeriesNotFoundError(symbol)
        count = min(sessions, SESSIONS)
        return DailySeries(
            symbol=symbol,
            asset_class="INDEX" if symbol == "SPX" else "EQUITY",
            currency="USD",
            days=self.days[-count:],
            closes=[float(value) for value in self.closes[-count:]],
            volumes=[1_000_000.0] * count,
            sources=["SYNTHETIC"] * count,
            observed=[False] * count,
            source_infos=[SYNTHETIC_SOURCE],
        )


def run_job(engine: Engine, store: MlflowModelStore) -> JobStatus:
    jobs = JobRepository(engine)
    service = TradingAgentService(
        jobs,
        Series(),
        SentimentRepository(engine),
        store,
        TradingAgentRepository(engine),
        lambda: FIXED_NOW,
        training_steps=SHORT_TRAINING,
    )
    worker = JobWorker(
        jobs, RecordedEvents(), {AGENT_TRAINING_KIND: service.run}, lambda: FIXED_NOW
    )
    finished = worker.run_once()
    assert finished is not None
    return finished.status


@pytest.fixture
def with_series(api: TestClient) -> Iterator[None]:
    application = cast(FastAPI, api.app)
    before = application.dependency_overrides[get_market_history]
    application.dependency_overrides[get_market_history] = Series
    yield
    application.dependency_overrides[get_market_history] = before


def trained_run(
    api: TestClient,
    authorization: Authorization,
    engine: Engine,
    store: MlflowModelStore,
    subject: str,
) -> dict[str, Any]:
    headers = authorization(subject=subject)
    started = api.post(ROUTE, json={"symbol": "KO", "algorithm": "PPO"}, headers=headers)
    assert started.status_code == 202, started.text
    assert run_job(engine, store) is JobStatus.SUCCEEDED
    [summary] = api.get(ROUTE, headers=headers).json()
    run: dict[str, Any] = api.get(f"{ROUTE}/{summary['id']}", headers=headers).json()
    return run


def test_a_run_compares_the_agent_on_a_year_it_never_saw(
    api: TestClient,
    with_series: None,
    authorization: Authorization,
    database_engine: Engine,
    model_store: MlflowModelStore,
) -> None:
    run = trained_run(api, authorization, database_engine, model_store, str(uuid4()))

    assert [line["code"] for line in run["comparison"]] == ["AGENT", "BUY_AND_HOLD", "CROSSOVER"]
    assert run["trainLastDay"] < run["testFirstDay"]
    assert len(run["decisions"]) == 252
    assert len(run["curves"]["days"]) == 252
    assert run["isSynthetic"] is True
    assert "pas un conseil" in run["disclaimer"]
    # La fiche du modèle et ses limites (EXT-148) ; l'entraînement est retrouvable dans MLflow
    assert run["modelRunId"]
    assert {fact["label"] for fact in run["modelCard"]} >= {
        "Méthode",
        "Test",
        "Récompense",
        "Version",
    }
    assert any("synthétique" in limit for limit in run["limits"])
    # La référence paie l'achat, puis suit le marché : elle ne part jamais de zéro trade
    assert run["comparison"][1]["trades"] == 1


def test_each_decision_is_explained_and_can_be_judged(
    api: TestClient,
    with_series: None,
    authorization: Authorization,
    database_engine: Engine,
    model_store: MlflowModelStore,
) -> None:
    subject = str(uuid4())
    run = trained_run(api, authorization, database_engine, model_store, subject)
    decision = run["decisions"][10]
    route = f"{ROUTE}/{run['id']}/decisions/{decision['day']}/review"

    accepted = api.put(route, json={"verdict": "DISAGREE"}, headers=authorization(subject=subject))
    read_again = api.get(f"{ROUTE}/{run['id']}", headers=authorization(subject=subject)).json()

    assert 0 <= decision["confidence"] <= 1
    assert decision["why"].startswith("Surtout ")
    effects = sum(reason["effect"] for reason in decision["reasons"])
    assert decision["baseConfidence"] + effects == pytest.approx(decision["confidence"], abs=1e-6)
    assert {reason["unit"] for reason in decision["reasons"]} <= {
        "PERCENT",
        "RATE",
        "INDEX",
        "MULTIPLE",
        "SCORE",
    }
    assert accepted.status_code == 204
    assert read_again["decisions"][10]["review"] == "DISAGREE"


def test_a_run_gives_the_regime_and_the_strategy_it_proposes(
    api: TestClient,
    with_series: None,
    authorization: Authorization,
    database_engine: Engine,
    model_store: MlflowModelStore,
) -> None:
    run = trained_run(api, authorization, database_engine, model_store, str(uuid4()))

    assert run["currentRegimeLabel"]
    assert run["proposedStrategy"]
    assert sum(line["sessions"] for line in run["regimes"]) == 252
    assert [line["feature"] for line in run["importance"]].count("sentiment_actif_7j") == 1


def test_a_run_is_read_only_by_its_owner(
    api: TestClient,
    with_series: None,
    authorization: Authorization,
    database_engine: Engine,
    model_store: MlflowModelStore,
) -> None:
    subject = str(uuid4())
    run = trained_run(api, authorization, database_engine, model_store, subject)
    stranger = authorization(subject=str(uuid4()))
    review = {"verdict": "AGREE"}
    route = f"{ROUTE}/{run['id']}/decisions/{run['decisions'][0]['day']}/review"

    assert api.get(f"{ROUTE}/{run['id']}", headers=stranger).status_code == 404
    assert api.put(route, json=review, headers=stranger).status_code == 404
    assert api.get(ROUTE, headers=stranger).json() == []


def test_a_day_without_a_decision_cannot_be_judged(
    api: TestClient,
    with_series: None,
    authorization: Authorization,
    database_engine: Engine,
    model_store: MlflowModelStore,
) -> None:
    subject = str(uuid4())
    run = trained_run(api, authorization, database_engine, model_store, subject)

    refused = api.put(
        f"{ROUTE}/{run['id']}/decisions/2001-01-01/review",
        json={"verdict": "AGREE"},
        headers=authorization(subject=subject),
    )

    assert refused.status_code == 404


def test_an_unknown_instrument_and_an_index_are_refused(
    api: TestClient, with_series: None, authorization: Authorization
) -> None:
    unknown = api.post(ROUTE, json={"symbol": "ZZZ", "algorithm": "DQN"}, headers=authorization())
    index = api.post(ROUTE, json={"symbol": "SPX", "algorithm": "DQN"}, headers=authorization())

    assert (unknown.status_code, unknown.json()["code"]) == (404, "INSTRUMENT_NOT_FOUND")
    assert (index.status_code, index.json()["code"]) == (400, "INSTRUMENT_NOT_TRADABLE")


def test_the_service_checks_the_permission(
    api: TestClient, with_series: None, authorization: Authorization
) -> None:
    refused = api.post(
        ROUTE, json={"symbol": "KO", "algorithm": "PPO"}, headers=authorization("market:read")
    )

    assert refused.status_code == 403


def test_the_administrator_sees_the_recent_runs_of_every_account(
    api: TestClient,
    with_series: None,
    authorization: Authorization,
    database_engine: Engine,
    model_store: MlflowModelStore,
) -> None:
    run = trained_run(api, authorization, database_engine, model_store, str(uuid4()))

    listed = api.get("/api/v1/ai/agent-models/runs", headers=authorization("ai_model:manage"))
    refused = api.get("/api/v1/ai/agent-models/runs", headers=authorization())

    assert run["id"] in {item["id"] for item in listed.json()}
    assert listed.json()[0]["trainingSteps"] == SHORT_TRAINING
    assert "decisions" not in listed.json()[0]
    assert refused.status_code == 403
