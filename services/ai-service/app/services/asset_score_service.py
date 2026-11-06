"""Noter un instrument avec la version active (IA-PRD-04, ADR-028 D9, F-AI-10).

Deux prédictions à 20 séances, chacune avec son explication SHAP : la volatilité, d'où la note de
risque, et le rendement, d'où la note de performance attendue. Une note se lit par rapport aux
prédictions du panier. Le modèle est lu une fois dans MLflow ; la note d'un instrument est gardée
10 minutes.
"""

import threading
from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime, timedelta

from app.domain.asset_score_model import AssetScoreVersion
from app.domain.asset_scores import HORIZON_SESSIONS, asset_rows
from app.domain.explanation_text import explanation_sentence
from app.domain.training_data import TrainingDataSource
from app.domain.trend_features import WARM_UP
from app.ml.asset_score_models import AssetScoreBundle, explain_row, percentile_score
from app.ml.model_store import ModelStore
from app.ml.trend_explanations import LocalExplanation
from app.services.asset_score_repository import AssetScoreRepository
from app.services.market_history_client import read_series

# Les variables demandent 50 séances d'historique
SCORE_SESSIONS = 80
CACHE_DURATION = timedelta(minutes=10)


@dataclass(frozen=True)
class AssetScore:
    symbol: str
    model: AssetScoreVersion
    last_day: str
    horizon_sessions: int
    risk_score: int
    performance_score: int
    # Volatilité annualisée attendue, et celle d'aujourd'hui, la référence naïve
    expected_volatility: float
    current_volatility: float
    # Rendement logarithmique attendu sur 20 séances, et son intervalle
    expected_return: float
    lower_return: float
    upper_return: float
    interval_level: float
    risk_explanation: LocalExplanation
    performance_explanation: LocalExplanation
    risk_sentence: str
    performance_sentence: str
    is_in_basket: bool
    has_synthetic_days: bool
    computed_at: datetime


def _sentence(explanation: LocalExplanation) -> str:
    return explanation_sentence(
        {item.feature: item.contribution for item in explanation.contributions}
    )


class AssetScoreService:
    def __init__(
        self,
        history: TrainingDataSource,
        store: ModelStore,
        models: AssetScoreRepository,
        clock: Callable[[], datetime],
    ) -> None:
        self.history = history
        self.store = store
        self.models = models
        self.clock = clock
        self._bundles: dict[str, AssetScoreBundle] = {}
        self._scores: dict[tuple[str, str], AssetScore] = {}
        self._lock = threading.Lock()

    def _bundle(self, model: AssetScoreVersion) -> AssetScoreBundle:
        with self._lock:
            if model.mlflow_run_id not in self._bundles:
                self._bundles[model.mlflow_run_id] = self.store.load_asset_scores(
                    model.mlflow_run_id
                )
            return self._bundles[model.mlflow_run_id]

    def score_if_trained(self, symbol: str) -> AssetScore | None:
        """Rien sans version active ni assez de séances : un état attendu, jamais une note
        inventée."""
        model = self.models.active()
        if model is None:
            return None
        now = self.clock()
        key = (symbol, model.mlflow_run_id)
        cached = self._scores.get(key)
        if cached is not None and now - cached.computed_at < CACHE_DURATION:
            return cached
        series = read_series(self.history, symbol, SCORE_SESSIONS)
        if len(series.days) <= WARM_UP:
            return None
        bundle = self._bundle(model)
        panel = asset_rows(symbol, series.days, series.closes, series.volumes)
        features = panel.features[-1]
        risk = explain_row(bundle.risk_model, features, bundle.training_sample, bundle.seed)
        performance = explain_row(
            bundle.return_model, features, bundle.training_sample, bundle.seed
        )
        lower, upper = bundle.return_interval
        score = AssetScore(
            symbol=symbol,
            model=model,
            last_day=series.days[-1],
            horizon_sessions=HORIZON_SESSIONS,
            risk_score=percentile_score(risk.prediction, bundle.risk_levels),
            performance_score=percentile_score(performance.prediction, bundle.return_levels),
            expected_volatility=max(risk.prediction, 0.0),
            current_volatility=float(panel.current_volatilities()[-1]),
            expected_return=performance.prediction,
            lower_return=performance.prediction + lower,
            upper_return=performance.prediction + upper,
            interval_level=bundle.interval_level,
            risk_explanation=risk,
            performance_explanation=performance,
            risk_sentence=_sentence(risk),
            performance_sentence=_sentence(performance),
            is_in_basket=symbol in model.symbols,
            has_synthetic_days=model.has_synthetic_days or series.has_synthetic_days,
            computed_at=now,
        )
        self._scores[key] = score
        return score
