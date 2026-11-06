"""Comparer les modèles du stress testing (ST-MDL-07, ADR-037 D7)."""

import json
from collections.abc import Callable
from dataclasses import asdict, dataclass
from datetime import datetime
from typing import Any
from uuid import UUID, uuid4

from sqlalchemy import Engine, text

from app.ml.model_store import ModelStore, TrainingRecord
from app.ml.reference_satellite import read_macro, read_panel
from app.ml.stress_models import (
    LAST_TEST_YEAR,
    LAST_TRAINING_YEAR,
    TargetComparison,
    build_dataset,
    compare_models,
)
from floorlight_auth import AuthenticatedUser
from floorlight_jobs import Job, JobRepository, ProgressReporter

MODEL_COMPARISON_KIND = "stress_model_comparison"
DEFAULT_SEED = 20261106


@dataclass(frozen=True)
class ModelComparison:
    id: UUID
    computed_at: str
    train_rows: int
    test_rows: int
    last_training_year: int
    last_test_year: int
    seed: int
    mlflow_run_id: str
    targets: list[TargetComparison]


def _metrics(targets: list[TargetComparison]) -> dict[str, float]:
    return {
        f"{target.target}.{item.family}.{name}": value
        for target in targets
        for item in target.scores
        for name, value in (("rmse", item.rmse), ("mae", item.mae), ("r2", item.r2))
    }


class StressModelService:
    def __init__(
        self,
        engine: Engine,
        jobs: JobRepository,
        store: ModelStore,
        clock: Callable[[], datetime],
        seed: int = DEFAULT_SEED,
    ) -> None:
        self.engine = engine
        self.jobs = jobs
        self.store = store
        self.clock = clock
        self.seed = seed

    def enqueue(self, author: AuthenticatedUser) -> Job:
        return self.jobs.enqueue(author.user_id, MODEL_COMPARISON_KIND, {}, self.clock())

    def run(self, job: Job, progress: ProgressReporter) -> UUID:
        progress.report(5, "Préparation du panel de banques")
        dataset = build_dataset(read_panel(), read_macro())
        split, targets = compare_models(
            dataset,
            self.seed,
            lambda label: progress.report(30, f"Comparaison des modèles : {label}"),
        )
        progress.report(85, "Enregistrement dans MLflow")
        run_id = self.store.save_measures(
            TrainingRecord(
                run_name=f"Comparaison du {self.clock().date().isoformat()}",
                params={
                    "seed": str(self.seed),
                    "last_training_year": str(LAST_TRAINING_YEAR),
                    "last_test_year": str(LAST_TEST_YEAR),
                    "train_rows": str(len(split.train)),
                    "test_rows": str(len(split.test)),
                },
                metrics=_metrics(targets),
                tags={"sources": "FDIC, Banque mondiale, Réserve fédérale"},
            )
        )
        comparison = ModelComparison(
            id=uuid4(),
            computed_at=self.clock().isoformat(),
            train_rows=len(split.train),
            test_rows=len(split.test),
            last_training_year=LAST_TRAINING_YEAR,
            last_test_year=LAST_TEST_YEAR,
            seed=self.seed,
            mlflow_run_id=run_id,
            targets=targets,
        )
        with self.engine.begin() as connection:
            connection.execute(
                text(
                    """
                    INSERT INTO stress_model_comparisons
                        (id, content, mlflow_run_id, started_by, created_at)
                    VALUES (:id, CAST(:content AS jsonb), :run_id, :owner, :at)
                    """
                ),
                {
                    "id": comparison.id,
                    "content": json.dumps(asdict(comparison), default=str),
                    "run_id": run_id,
                    "owner": job.owner_id,
                    "at": self.clock(),
                },
            )
        return comparison.id

    def latest(self) -> dict[str, Any] | None:
        query = text(
            "SELECT content FROM stress_model_comparisons ORDER BY created_at DESC LIMIT 1"
        )
        with self.engine.connect() as connection:
            content: dict[str, Any] | None = connection.execute(query).scalar_one_or_none()
        return content
