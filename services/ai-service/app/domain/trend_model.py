"""Une version entraînée de la prédiction de tendance d'un instrument (ADM-07, ADR-028 D2)."""

from dataclasses import dataclass
from datetime import date, datetime
from uuid import UUID

from app.domain.training_data import DataSourceInfo


@dataclass(frozen=True)
class AlgorithmScores:
    """Mesures hors échantillon d'un modèle comparé (walk-forward, F-AI-02, F-AI-03)."""

    code: str
    mean_absolute_error: float
    direction_accuracy: float
    interval_coverage: float
    predictions: int


@dataclass(frozen=True)
class SentimentComparison:
    """XGBoost sans et avec sentiment, sur les séances testées qui avaient des titres (F-AI-13)."""

    sessions: int
    error_without: float
    error_with: float
    direction_without: float
    direction_with: float
    # Assez de séances testées et apprises ; sinon l'écran dit qu'il est trop tôt pour conclure
    is_conclusive: bool
    # Séances avec des titres vues au dernier réentraînement testé
    training_sessions: int = 0


@dataclass(frozen=True)
class TrendModelVersion:
    id: UUID
    symbol: str
    version: int
    is_active: bool
    # Le modèle appris à la plus petite erreur hors échantillon (ADR-028 D4)
    chosen_algorithm: str
    scores: list[AlgorithmScores]
    global_importance: dict[str, float]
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
    # Rien tant qu'aucune séance testée n'a de titre, et sur les versions d'avant la tranche 7c
    sentiment_comparison: SentimentComparison | None = None

    def scores_of(self, code: str) -> AlgorithmScores:
        return next(scores for scores in self.scores if scores.code == code)

    def beats_baseline(self, code: str) -> bool:
        """Vrai si le modèle fait une plus petite erreur moyenne que la référence naïve."""
        baseline = self.scores_of("NAIVE").mean_absolute_error
        return self.scores_of(code).mean_absolute_error < baseline
