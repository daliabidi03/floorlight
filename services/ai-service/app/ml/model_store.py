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

from app.ml.asset_score_models import AssetScoreBundle
from app.ml.trend_models import TrendModel

EXPERIMENT = "floorlight-tendance"
ASSET_SCORE_EXPERIMENT = "floorlight-score-actifs"
SENTIMENT_EXPERIMENT = "floorlight-sentiment"
PORTFOLIO_EXPERIMENT = "floorlight-recommandations"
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

    def save_asset_scores(self, record: TrainingRecord, bundle: AssetScoreBundle) -> str: ...

    def save_measures(
        self, record: TrainingRecord, experiment: str = SENTIMENT_EXPERIMENT
    ) -> str: ...

    def load_asset_scores(self, run_id: str) -> AssetScoreBundle: ...


class MlflowModelStore:
    def __init__(self, tracking_uri: str, artifact_location: str | None = None) -> None:
        self.client = MlflowClient(tracking_uri=tracking_uri)
        self.artifact_location = artifact_location

    def _experiment_id(self, name: str) -> str:
        found = self.client.get_experiment_by_name(name)
        if found is not None:
            experiment_id: str = found.experiment_id
            return experiment_id
        created: str = self.client.create_experiment(name, artifact_location=self.artifact_location)
        return created

    def _save(
        self,
        experiment: str,
        record: TrainingRecord,
        bundle: TrendBundle | AssetScoreBundle | None,
    ) -> str:
        run = self.client.create_run(self._experiment_id(experiment), run_name=record.run_name)
        run_id: str = run.info.run_id
        for name, value in record.params.items():
            self.client.log_param(run_id, name, value)
        for name, metric in record.metrics.items():
            self.client.log_metric(run_id, name, metric)
        for name, tag in record.tags.items():
            self.client.set_tag(run_id, name, tag)
        if bundle is not None:
            with tempfile.TemporaryDirectory() as folder:
                path = Path(folder) / BUNDLE_FILE
                path.write_bytes(pickle.dumps(bundle))
                self.client.log_artifact(run_id, str(path))
        self.client.set_terminated(run_id)
        return run_id

    def _load(self, run_id: str) -> object:
        with tempfile.TemporaryDirectory() as folder:
            path = Path(self.client.download_artifacts(run_id, BUNDLE_FILE, folder))
            # Un paquet écrit par ai-service lui-même, lu dans son propre registre
            bundle: object = pickle.loads(path.read_bytes())  # noqa: S301
        return bundle

    def save(self, record: TrainingRecord, bundle: TrendBundle) -> str:
        return self._save(EXPERIMENT, record, bundle)

    def load(self, run_id: str) -> TrendBundle:
        bundle = self._load(run_id)
        if not isinstance(bundle, TrendBundle):
            raise TypeError(f"Artefact inattendu dans l'exécution {run_id}")
        return bundle

    def save_asset_scores(self, record: TrainingRecord, bundle: AssetScoreBundle) -> str:
        return self._save(ASSET_SCORE_EXPERIMENT, record, bundle)

    def save_measures(self, record: TrainingRecord, experiment: str = SENTIMENT_EXPERIMENT) -> str:
        """Une analyse sans modèle à garder : seules ses mesures vont dans MLflow."""
        return self._save(experiment, record, None)

    def load_asset_scores(self, run_id: str) -> AssetScoreBundle:
        bundle = self._load(run_id)
        if not isinstance(bundle, AssetScoreBundle):
            raise TypeError(f"Artefact inattendu dans l'exécution {run_id}")
        return bundle
