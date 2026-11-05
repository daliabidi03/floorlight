"""Prédiction de tendance de bout en bout (IA-PRD-01, XAI-INT, ADM-07, UI-09) : entraînement par le
worker, registre MLflow, prédiction expliquée, activation auditée, analyses gardées, erreurs."""

import math
from collections.abc import Callable
from datetime import timedelta
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from app.domain.sentiment import AnalysedArticle, SentimentScores
from app.domain.trend_features import FEATURE_NAMES
from app.ml.model_store import MlflowModelStore
from app.services.sentiment_repository import SentimentRepository
from app.services.trend_model_repository import TrendModelRepository
from app.services.trend_training_service import TREND_TRAINING_KIND, TrendTrainingService
from floorlight_jobs import Job, JobRepository, JobStatus, JobWorker
from tests.integration.conftest import (
    FIXED_NOW,
    SYMBOL,
    UNAVAILABLE_SYMBOL,
    FakeMarketHistory,
)

ADMIN_PERMISSIONS = ("ai:use", "ai_model:manage")
Authorization = Callable[..., dict[str, str]]


class RecordedEvents:
    def __init__(self) -> None:
        self.messages: list[str] = []

    def publish(self, job: Job) -> None:
        self.messages.append(job.message)


def run_worker_once(
    engine: Engine, history: FakeMarketHistory, store: MlflowModelStore
) -> tuple[Job | None, RecordedEvents]:
    events = RecordedEvents()
    jobs = JobRepository(engine)
    training = TrendTrainingService(
        engine,
        jobs,
        history,
        store,
        TrendModelRepository(engine),
        SentimentRepository(engine),
        lambda: FIXED_NOW,
    )
    worker = JobWorker(jobs, events, {TREND_TRAINING_KIND: training.run}, lambda: FIXED_NOW)
    return worker.run_once(), events


def train(
    api: TestClient,
    authorization: Authorization,
    engine: Engine,
    history: FakeMarketHistory,
    store: MlflowModelStore,
) -> dict[str, object]:
    started = api.post(
        "/api/v1/ai/trend-models/trainings",
        json={"symbol": SYMBOL},
        headers=authorization(*ADMIN_PERMISSIONS, role="ADMIN"),
    )
    assert started.status_code == 202, started.text
    assert started.headers["Location"] == f"/api/v1/ai/jobs/{started.json()['jobId']}"
    finished, _ = run_worker_once(engine, history, store)
    assert finished is not None
    assert finished.status == JobStatus.SUCCEEDED, finished.error
    job = api.get(
        started.headers["Location"], headers=authorization(*ADMIN_PERMISSIONS, role="ADMIN")
    ).json()
    assert job["status"] == "SUCCEEDED"
    body: dict[str, object] = job
    return body


def audit_actions(engine: Engine) -> list[str]:
    with engine.connect() as connection:
        return list(
            connection.execute(text("SELECT action FROM audit_outbox ORDER BY occurred_at, action"))
            .scalars()
            .all()
        )


def test_training_compares_five_models_and_the_first_version_predicts(
    api: TestClient,
    authorization: Authorization,
    database_engine: Engine,
    market_history: FakeMarketHistory,
    model_store: MlflowModelStore,
) -> None:
    api.post(
        "/api/v1/ai/trend-models/trainings",
        json={"symbol": SYMBOL},
        headers=authorization(*ADMIN_PERMISSIONS, role="ADMIN"),
    )
    finished, events = run_worker_once(database_engine, market_history, model_store)

    assert finished is not None and finished.status == JobStatus.SUCCEEDED, finished
    # Un signe de vie à chaque bloc walk-forward de chaque modèle : la santé du worker en dépend
    walk_forward = [message for message in events.messages if "walk-forward" in message]
    assert len(walk_forward) >= 5 * 3
    models = api.get(
        "/api/v1/ai/trend-models", headers=authorization(*ADMIN_PERMISSIONS, role="ADMIN")
    ).json()
    assert len(models) == 1
    model = models[0]
    assert model["version"] == 1
    assert model["isActive"] is True
    assert {score["algorithm"] for score in model["scores"]} == {
        "NAIVE",
        "ARIMA",
        "XGBOOST",
        "XGBOOST_SENTIMENT",
        "LSTM",
    }
    # Sans titre, rien à comparer : l'écran le dit, aucun chiffre n'est inventé
    assert model["sentimentComparison"] is None
    baseline = next(score for score in model["scores"] if score["isBaseline"])
    assert baseline["beatsBaseline"] is False
    assert model["hasSyntheticDays"] is True
    assert [source["code"] for source in model["dataSources"]] == ["SYNTHETIC"]
    assert model["dataSources"][0]["licence"]
    assert model["lastDay"] == market_history.days[-1]
    assert model["firstTestDay"] > model["firstDay"]
    assert model["mlflowRunId"]
    assert audit_actions(database_engine) == ["AI_MODEL_TRAINED"]

    response = api.get(f"/api/v1/ai/predictions/{SYMBOL}", headers=authorization())

    assert response.status_code == 200, response.text
    assert response.json()["symbol"] == SYMBOL
    prediction = response.json()["prediction"]
    assert prediction["model"]["id"] == model["id"]
    assert prediction["lastDay"] == market_history.days[-1]
    assert prediction["horizonSessions"] == 5
    assert prediction["currency"] == "USD"
    assert prediction["lowerChange"] <= prediction["expectedChange"] <= prediction["upperChange"]
    assert prediction["intervalLevel"] == pytest.approx(0.8)
    assert prediction["disclaimer"] == "Simulation éducative — pas un conseil en investissement."
    assert prediction["hasSyntheticDays"] is True
    expected_price = market_history.closes[-1] * (1 + prediction["expectedChange"])
    assert float(prediction["expectedPrice"]) == pytest.approx(expected_price, rel=1e-6)
    explanation = prediction["explanation"]
    contributions = sum(item["contribution"] for item in explanation["contributions"])
    assert explanation["baseValue"] + contributions == pytest.approx(
        explanation["prediction"], abs=1e-6
    )
    assert math.expm1(explanation["prediction"]) == pytest.approx(prediction["expectedChange"])
    assert explanation["sentence"]
    assert len(explanation["globalImportance"]) == len(FEATURE_NAMES)
    # La prédiction affichée vient toujours d'un modèle appris, expliqué par ses variables
    assert prediction["model"]["chosenAlgorithm"] in {"ARIMA", "XGBOOST", "LSTM"}
    assert any(item["contribution"] != 0 for item in explanation["contributions"])
    assert prediction["baselineChange"] != prediction["expectedChange"]


def test_a_title_reaches_the_model_and_the_comparison_is_kept(
    api: TestClient,
    authorization: Authorization,
    database_engine: Engine,
    market_history: FakeMarketHistory,
    model_store: MlflowModelStore,
) -> None:
    # Des titres il y a 200 jours : leurs séances sont testées et leur résultat est connu
    published = FIXED_NOW - timedelta(days=200)
    articles = [
        AnalysedArticle(
            article_id=number,
            title="Coca-Cola profit jumps",
            link=f"https://exemple.test/{number}",
            publisher="Essai",
            published_at=published + timedelta(days=number),
            language="en",
            symbols=(SYMBOL,),
            scores=SentimentScores(0.8, 0.1, 0.1),
        )
        for number in range(1, 15)
    ]
    SentimentRepository(database_engine).save(articles, {"en": "FINBERT"}, FIXED_NOW)

    api.post(
        "/api/v1/ai/trend-models/trainings",
        json={"symbol": SYMBOL},
        headers=authorization(*ADMIN_PERMISSIONS, role="ADMIN"),
    )
    finished, _ = run_worker_once(database_engine, market_history, model_store)
    assert finished is not None and finished.status == JobStatus.SUCCEEDED, finished

    models = api.get(
        "/api/v1/ai/trend-models", headers=authorization(*ADMIN_PERMISSIONS, role="ADMIN")
    ).json()
    comparison = models[0]["sentimentComparison"]
    # Du lendemain du premier titre aux 7 jours après le dernier : une vingtaine de séances
    assert 10 <= comparison["sessions"] <= 22
    assert comparison["errorWithout"] > 0
    assert comparison["errorWith"] > 0
    assert comparison["trainingSessions"] >= 0
    assert comparison["isConclusive"] is False


def test_a_new_version_waits_for_the_administrator_and_activation_is_audited(
    api: TestClient,
    authorization: Authorization,
    database_engine: Engine,
    market_history: FakeMarketHistory,
    model_store: MlflowModelStore,
) -> None:
    train(api, authorization, database_engine, market_history, model_store)
    second = train(api, authorization, database_engine, market_history, model_store)
    admin = authorization(*ADMIN_PERMISSIONS, role="ADMIN")

    versions = api.get("/api/v1/ai/trend-models", headers=admin).json()
    assert [(item["version"], item["isActive"]) for item in versions] == [(2, False), (1, True)]
    assert versions[0]["id"] == second["resultId"]

    activated = api.post(f"/api/v1/ai/trend-models/{second['resultId']}/activate", headers=admin)

    assert activated.status_code == 200, activated.text
    assert activated.json()["isActive"] is True
    versions = api.get("/api/v1/ai/trend-models", headers=admin).json()
    assert [(item["version"], item["isActive"]) for item in versions] == [(2, True), (1, False)]
    assert audit_actions(database_engine).count("AI_MODEL_ACTIVATED") == 1
    forecast = api.get(f"/api/v1/ai/predictions/{SYMBOL}", headers=authorization()).json()
    assert forecast["prediction"]["model"]["version"] == 2


def test_a_kept_prediction_reopens_as_shown_and_only_for_its_owner(
    api: TestClient,
    authorization: Authorization,
    database_engine: Engine,
    market_history: FakeMarketHistory,
    model_store: MlflowModelStore,
) -> None:
    train(api, authorization, database_engine, market_history, model_store)
    owner = str(uuid4())
    shown = api.get(f"/api/v1/ai/predictions/{SYMBOL}", headers=authorization(subject=owner))

    kept = api.post(
        "/api/v1/ai/prediction-analyses",
        json={"symbol": SYMBOL},
        headers=authorization(subject=owner),
    )

    assert kept.status_code == 201, kept.text
    analysis = kept.json()
    assert analysis["prediction"] == shown.json()["prediction"]
    listed = api.get("/api/v1/ai/prediction-analyses", headers=authorization(subject=owner)).json()
    assert [item["id"] for item in listed] == [analysis["id"]]
    reopened = api.get(
        f"/api/v1/ai/prediction-analyses/{analysis['id']}", headers=authorization(subject=owner)
    )
    assert reopened.json() == analysis
    stranger = authorization(subject=str(uuid4()))
    hidden = api.get(f"/api/v1/ai/prediction-analyses/{analysis['id']}", headers=stranger)
    assert hidden.status_code == 404
    assert hidden.json()["code"] == "ANALYSIS_NOT_FOUND"
    assert api.get("/api/v1/ai/prediction-analyses", headers=stranger).json() == []


def test_no_model_is_an_empty_forecast_and_errors_are_explained(
    api: TestClient, authorization: Authorization
) -> None:
    admin = authorization(*ADMIN_PERMISSIONS, role="ADMIN")

    without_model = api.get(f"/api/v1/ai/predictions/{SYMBOL}", headers=authorization())
    keep_without_model = api.post(
        "/api/v1/ai/prediction-analyses", json={"symbol": SYMBOL}, headers=authorization()
    )
    unknown = api.post("/api/v1/ai/trend-models/trainings", json={"symbol": "NOPE"}, headers=admin)
    unavailable = api.post(
        "/api/v1/ai/trend-models/trainings", json={"symbol": UNAVAILABLE_SYMBOL}, headers=admin
    )
    malformed = api.get("/api/v1/ai/predictions/ko%20!", headers=authorization())

    # Pas encore de modèle : un état attendu de la fiche actif (200, rien d'inventé), pas une erreur
    assert without_model.status_code == 200
    assert without_model.json() == {"symbol": SYMBOL, "prediction": None}
    assert (keep_without_model.status_code, keep_without_model.json()["code"]) == (
        404,
        "NO_TREND_MODEL",
    )
    assert (unknown.status_code, unknown.json()["code"]) == (404, "INSTRUMENT_NOT_FOUND")
    assert (unavailable.status_code, unavailable.json()["code"]) == (503, "HISTORY_UNAVAILABLE")
    assert malformed.status_code == 400
    assert unknown.headers["content-type"] == "application/problem+json"


def test_permissions_are_checked_by_the_service(
    api: TestClient, authorization: Authorization
) -> None:
    trader = authorization()
    without_ai = authorization("market:read")

    assert api.get("/api/v1/ai/trend-models", headers=trader).status_code == 403
    assert (
        api.post(
            "/api/v1/ai/trend-models/trainings", json={"symbol": SYMBOL}, headers=trader
        ).status_code
        == 403
    )
    assert api.get(f"/api/v1/ai/predictions/{SYMBOL}", headers=without_ai).status_code == 403
    assert api.get("/api/v1/ai/prediction-analyses", headers=without_ai).status_code == 403


def test_a_job_is_seen_only_by_its_owner_and_can_be_cancelled_while_waiting(
    api: TestClient, authorization: Authorization
) -> None:
    owner = str(uuid4())
    admin = authorization(*ADMIN_PERMISSIONS, role="ADMIN", subject=owner)
    started = api.post(
        "/api/v1/ai/trend-models/trainings", json={"symbol": SYMBOL}, headers=admin
    ).json()
    job_path = f"/api/v1/ai/jobs/{started['jobId']}"

    other = authorization(*ADMIN_PERMISSIONS, role="ADMIN", subject=str(uuid4()))
    assert api.get(job_path, headers=other).status_code == 404
    cancelled = api.post(f"{job_path}/cancel", headers=admin)

    assert cancelled.status_code == 200
    assert cancelled.json()["status"] == "CANCELLED"
