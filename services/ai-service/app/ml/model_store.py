"""Les modèles entraînés, gardés dans MLflow (ADR-028 D2, NFR-09).

Chaque entraînement est une exécution MLflow : paramètres (graine, fenêtre), mesures de chaque
modèle et de la référence, étiquettes (source des données, journées synthétiques), et un artefact,
le paquet des modèles ajustés. ai-service ne relit que les paquets qu'il a écrits lui-même.
"""

import pickle
import tempfile
from dataclasses import dataclass
from pathlib import Path
from typing import Protocol

from mlflow import MlflowClient

from app.ml.trend_models import TrendModel

EXPERIMENT = "floorlight-tendance"
BUNDLE_FILE = "trend_bundle.pkl"


@dataclass(frozen=True)
class TrendBundle:
    """Les modèles ajustés sur toutes les lignes connues, et l'intervalle de chacun."""

    models: dict[str, TrendModel]
    # Écarts à ajouter à une prédiction, tirés des erreurs hors échantillon : (bas, haut)
    intervals: dict[str, tuple[float, float]]
    interval_level: float
    chosen: str
    seed: int


@dataclass(frozen=True)
class TrainingRecord:
    run_name: str
    params: dict[str, str]
    metrics: dict[str, float]
    tags: dict[str, str]


class ModelStore(Protocol):
    def save(self, record: TrainingRecord, bundle: TrendBundle) -> str: ...

    def load(self, run_id: str) -> TrendBundle: ...


class MlflowModelStore:
    def __init__(self, tracking_uri: str, artifact_location: str | None = None) -> None:
        self.client = MlflowClient(tracking_uri=tracking_uri)
        self.artifact_location = artifact_location

    def _experiment_id(self) -> str:
        found = self.client.get_experiment_by_name(EXPERIMENT)
        if found is not None:
            experiment_id: str = found.experiment_id
            return experiment_id
        created: str = self.client.create_experiment(
            EXPERIMENT, artifact_location=self.artifact_location
        )
        return created

    def save(self, record: TrainingRecord, bundle: TrendBundle) -> str:
        run = self.client.create_run(self._experiment_id(), run_name=record.run_name)
        run_id: str = run.info.run_id
        for name, value in record.params.items():
            self.client.log_param(run_id, name, value)
        for name, metric in record.metrics.items():
            self.client.log_metric(run_id, name, metric)
        for name, tag in record.tags.items():
            self.client.set_tag(run_id, name, tag)
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / BUNDLE_FILE
            path.write_bytes(pickle.dumps(bundle))
            self.client.log_artifact(run_id, str(path))
        self.client.set_terminated(run_id)
        return run_id

    def load(self, run_id: str) -> TrendBundle:
        with tempfile.TemporaryDirectory() as folder:
            path = Path(self.client.download_artifacts(run_id, BUNDLE_FILE, folder))
            # Un paquet écrit par ai-service lui-même, lu dans son propre registre
            bundle = pickle.loads(path.read_bytes())  # noqa: S301
        if not isinstance(bundle, TrendBundle):
            raise TypeError(f"Artefact inattendu dans l'exécution {run_id}")
        return bundle
