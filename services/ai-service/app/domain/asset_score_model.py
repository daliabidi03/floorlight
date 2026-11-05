"""Une version entraînée du modèle commun du score des actifs (ADM-07, ADR-028 D9)."""

from dataclasses import dataclass
from datetime import date, datetime
from uuid import UUID

from app.domain.training_data import DataSourceInfo


@dataclass(frozen=True)
class AssetScoreMeasures:
    """Erreurs hors échantillon, face aux références naïves (F-AI-10)."""

    risk_error: float
    risk_baseline_error: float
    return_error: float
    return_baseline_error: float
    direction_accuracy: float
    predictions: int


@dataclass(frozen=True)
class AssetScoreVersion:
    id: UUID
    version: int
    is_active: bool
    scores: AssetScoreMeasures
    risk_importance: dict[str, float]
    return_importance: dict[str, float]
    # Les instruments du panier réellement appris
    symbols: list[str]
    data_sources: list[DataSourceInfo]
    has_synthetic_days: bool
    first_day: date
    last_day: date
    first_test_day: date
    last_test_day: date
    seed: int
    mlflow_run_id: str
    trained_by: UUID
    trained_at: datetime
