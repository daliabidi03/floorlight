"""Prédire la tendance d'un instrument avec sa version active (IA-PRD-01, ADR-028 D2, D4, D6).

La prédiction porte sur les 5 séances qui suivent la dernière clôture connue. Elle vient du modèle
retenu à l'entraînement, avec l'intervalle de ses erreurs hors échantillon et son explication
(SHAP, et LIME en complément). Le paquet des modèles est lu une fois dans MLflow ; la prédiction
d'un jour est gardée 10 minutes.
"""

import math
import threading
from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime, timedelta

import numpy as np

from app.domain.explanation_text import explanation_sentence
from app.domain.training_data import DailySeries, TrainingDataSource
from app.domain.trend_features import HORIZON_SESSIONS, build_dataset
from app.domain.trend_model import TrendModelVersion
from app.ml.model_store import ModelStore, TrendBundle
from app.ml.trend_explanations import LocalExplanation, explain
from app.ml.trend_models import NAIVE
from app.services.errors import NotFoundError
from app.services.market_history_client import read_series
from app.services.sentiment_repository import SentimentRepository
from app.services.trend_model_repository import TrendModelRepository

# Assez de séances pour les variables (50), la séquence du LSTM (20) et le fond des explications
PREDICTION_SESSIONS = 320
CACHE_DURATION = timedelta(minutes=10)


class NoTrendModelError(NotFoundError):
    """Aucune version active pour cet instrument : rien à prédire, plutôt qu'une valeur inventée."""

    def __init__(self, symbol: str) -> None:
        super().__init__(
            "NO_TREND_MODEL", f"Aucun modèle de tendance n'a encore été entraîné pour {symbol}."
        )
        self.symbol = symbol


@dataclass(frozen=True)
class TrendPrediction:
    symbol: str
    model: TrendModelVersion
    last_day: str
    last_close: float
    currency: str
    horizon_sessions: int
    # Rendement logarithmique prévu des 5 séances, et son intervalle
    predicted_return: float
    lower_return: float
    upper_return: float
    interval_level: float
    # Ce que prévoit la référence naïve, la mesure à battre (ADR-028 D4)
    baseline_return: float
    explanation: LocalExplanation
    sentence: str
    has_synthetic_days: bool
    computed_at: datetime

    def price_of(self, log_return: float) -> float:
        return self.last_close * math.exp(log_return)


class TrendPredictionService:
    def __init__(
        self,
        history: TrainingDataSource,
        store: ModelStore,
        models: TrendModelRepository,
        sentiments: SentimentRepository,
        clock: Callable[[], datetime],
    ) -> None:
        self.history = history
        self.store = store
        self.models = models
        self.sentiments = sentiments
        self.clock = clock
        self._bundles: dict[str, TrendBundle] = {}
        self._predictions: dict[tuple[str, str], TrendPrediction] = {}
        self._lock = threading.Lock()

    def _bundle(self, model: TrendModelVersion) -> TrendBundle:
        with self._lock:
            if model.mlflow_run_id not in self._bundles:
                self._bundles[model.mlflow_run_id] = self.store.load(model.mlflow_run_id)
            return self._bundles[model.mlflow_run_id]

    def predict(self, symbol: str) -> TrendPrediction:
        """La prédiction de la version active ; sans version, une erreur 404."""
        prediction = self.predict_if_trained(symbol)
        if prediction is None:
            raise NoTrendModelError(symbol)
        return prediction

    def predict_if_trained(self, symbol: str) -> TrendPrediction | None:
        """Rien tant qu'aucune version n'est active : un état attendu de la fiche actif, pas une
        erreur (aucune prévision n'est inventée)."""
        model = self.models.active(symbol)
        if model is None:
            return None
        now = self.clock()
        key = (symbol, model.mlflow_run_id)
        cached = self._predictions.get(key)
        if cached is not None and now - cached.computed_at < CACHE_DURATION:
            return cached
        bundle = self._bundle(model)
        series: DailySeries = read_series(self.history, symbol, PREDICTION_SESSIONS)
        dataset = self.sentiments.add_to(
            build_dataset(series.days, series.closes, series.volumes), symbol
        )
        row = len(dataset.days) - 1
        lower, upper = bundle.intervals[bundle.chosen]
        last_row = np.array([row], dtype=np.int64)
        baseline = float(bundle.models[NAIVE].predict(dataset, last_row)[0])
        explanation = explain(
            bundle.models[bundle.chosen], dataset, row, dataset.labelled_rows(), bundle.seed
        )
        prediction = TrendPrediction(
            symbol=symbol,
            model=model,
            last_day=dataset.days[row],
            last_close=series.closes[-1],
            currency=series.currency,
            horizon_sessions=HORIZON_SESSIONS,
            predicted_return=explanation.prediction,
            lower_return=explanation.prediction + lower,
            upper_return=explanation.prediction + upper,
            interval_level=bundle.interval_level,
            baseline_return=baseline,
            explanation=explanation,
            sentence=explanation_sentence(
                {item.feature: item.contribution for item in explanation.contributions}
            ),
            has_synthetic_days=model.has_synthetic_days or series.has_synthetic_days,
            computed_at=now,
        )
        self._predictions[key] = prediction
        return prediction
