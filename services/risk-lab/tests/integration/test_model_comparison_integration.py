"""Comparer les modèles de bout en bout : le job, le résultat gardé, MLflow (ST-MDL-07)."""

from collections.abc import Callable
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import Engine

from app.ml.model_store import TrainingRecord
from app.services.stress_model_service import MODEL_COMPARISON_KIND, StressModelService
from floorlight_jobs import Job, JobRepository, JobStatus, JobWorker
from tests.integration.conftest import FIXED_NOW

Authorization = Callable[..., dict[str, str]]

ROUTE = "/api/v1/risk-lab/model-comparisons"


class RecordedEvents:
    def publish(self, job: Job) -> None:
        """Rien à publier dans un test."""


class RecordedStore:
    def __init__(self) -> None:
        self.records: list[TrainingRecord] = []

    def save_measures(self, record: TrainingRecord) -> str:
        self.records.append(record)
        return "run-1"


def test_a_comparison_is_kept_and_goes_to_mlflow(
    api: TestClient, authorization: Authorization, database_engine: Engine
) -> None:
    headers = authorization(subject=str(uuid4()))
    store = RecordedStore()
    assert api.get(f"{ROUTE}/latest", headers=headers).json() == {"comparison": None}

    assert api.post(ROUTE, headers=headers).status_code == 202
    jobs = JobRepository(database_engine)
    service = StressModelService(database_engine, jobs, store, lambda: FIXED_NOW)
    worker = JobWorker(
        jobs, RecordedEvents(), {MODEL_COMPARISON_KIND: service.run}, lambda: FIXED_NOW
    )
    finished = worker.run_once()

    assert finished is not None
    assert finished.status is JobStatus.SUCCEEDED
    comparison = api.get(f"{ROUTE}/latest", headers=headers).json()["comparison"]
    assert comparison["mlflowRunId"] == "run-1"
    assert comparison["lastTestYear"] == 2010
    assert {item["target"] for item in comparison["targets"]} == {"npl_change", "roa_change"}
    assert len(comparison["targets"][0]["scores"]) == 4
    assert "npl_change.RANDOM_FOREST.rmse" in store.records[0].metrics
    assert store.records[0].params["seed"] == "20261106"


def test_the_service_checks_the_permission(api: TestClient, authorization: Authorization) -> None:
    assert api.post(ROUTE, headers=authorization("market:read")).status_code == 403
