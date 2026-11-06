"""Les comparaisons de modèles, gardées dans MLflow (ST-MDL-07, NFR-09)."""

from dataclasses import dataclass
from typing import Protocol

from mlflow.entities import Metric, Param, RunTag
from mlflow.tracking import MlflowClient

EXPERIMENT = "floorlight-stress-models"
ACTUARIAL_EXPERIMENT = "floorlight-actuarial-models"


@dataclass(frozen=True)
class TrainingRecord:
    run_name: str
    params: dict[str, str]
    metrics: dict[str, float]
    tags: dict[str, str]
    experiment: str = EXPERIMENT


class ModelStore(Protocol):
    def save_measures(self, record: TrainingRecord) -> str: ...


class MlflowModelStore:
    def __init__(self, tracking_uri: str) -> None:
        self.client = MlflowClient(tracking_uri=tracking_uri)

    def _experiment_id(self, name: str) -> str:
        experiment = self.client.get_experiment_by_name(name)
        if experiment is not None:
            return str(experiment.experiment_id)
        return str(self.client.create_experiment(name))

    def save_measures(self, record: TrainingRecord) -> str:
        run = self.client.create_run(
            self._experiment_id(record.experiment), run_name=record.run_name, tags=record.tags
        )
        run_id = str(run.info.run_id)
        self.client.log_batch(
            run_id,
            metrics=[Metric(name, value, 0, 0) for name, value in record.metrics.items()],
            params=[Param(name, value) for name, value in record.params.items()],
            tags=[RunTag(name, value) for name, value in record.tags.items()],
        )
        self.client.set_terminated(run_id)
        return run_id
