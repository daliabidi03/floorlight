"""Entraîner la prédiction de tendance d'un instrument (IA-PRD-01, ADM-07, ADR-028 D2 à D4).

Un calcul long : l'administrateur le demande (`enqueue`), le worker le fait (`run`). Les cinq
modèles sont évalués en walk-forward, puis ajustés sur toutes les lignes connues ; le paquet va
dans MLflow, la version et sa trace d'audit sont écrites dans la même transaction. La première
version d'un instrument devient active ; les suivantes attendent l'administrateur.
"""

from collections.abc import Callable
from datetime import date, datetime
from uuid import UUID, uuid4

from sqlalchemy import Engine

from app.domain.training_data import (
    SeriesNotFoundError,
    TrainingDataSource,
    TrainingDataUnavailableError,
)
from app.domain.trend_features import build_dataset
from app.domain.trend_model import AlgorithmScores, SentimentComparison, TrendModelVersion
from app.ml.model_store import ModelStore, TrainingRecord, TrendBundle
from app.ml.trend_evaluation import MIN_TRAIN_ROWS, REFIT_STEP, compare_sentiment, evaluate
from app.ml.trend_explanations import global_importance
from app.ml.trend_models import LABELS, all_models
from app.services.market_history_client import read_series
from app.services.sentiment_repository import SentimentRepository
from app.services.trend_model_repository import TrendModelRepository
from floorlight_audit import Author, record_action
from floorlight_auth import AccountType, AuthenticatedUser
from floorlight_jobs import Job, JobFailedError, JobRepository, ProgressReporter

TREND_TRAINING_KIND = "trend_training"
# Cinq ans de séances : une année d'entraînement initial, quatre de prédictions hors échantillon
TRAINING_SESSIONS = 1260
# Graine de toute la chaîne (tirages, XGBoost, LSTM), inscrite dans MLflow (ADR-028 D7)
DEFAULT_SEED = 20261103
TARGET = "TREND_MODEL"
# Deux séances suffisent pour savoir, avant de mettre en file, que l'instrument existe
EXISTENCE_CHECK_SESSIONS = 2


def comparison_metrics(comparison: SentimentComparison | None) -> dict[str, float]:
    """La comparaison « avec / sans sentiment » dans MLflow (CLAUDE.md §10)."""
    if comparison is None:
        return {}
    return {
        "sentiment.mae_sans": comparison.error_without,
        "sentiment.mae_avec": comparison.error_with,
        "sentiment.direction_sans": comparison.direction_without,
        "sentiment.direction_avec": comparison.direction_with,
    }


class TrendTrainingService:
    def __init__(
        self,
        engine: Engine,
        jobs: JobRepository,
        history: TrainingDataSource,
        store: ModelStore,
        models: TrendModelRepository,
        sentiments: SentimentRepository,
        clock: Callable[[], datetime],
        seed: int = DEFAULT_SEED,
    ) -> None:
        self.engine = engine
        self.jobs = jobs
        self.history = history
        self.store = store
        self.models = models
        self.sentiments = sentiments
        self.clock = clock
        self.seed = seed

    def enqueue(self, author: AuthenticatedUser, symbol: str) -> Job:
        """Le calcul attend le worker ; ses rôles serviront à la trace d'audit de la version.
        Un instrument inconnu est refusé tout de suite (404) plutôt qu'au bout de la file."""
        normalized = symbol.strip().upper()
        read_series(self.history, normalized, EXISTENCE_CHECK_SESSIONS)
        parameters = {"symbol": normalized, "roles": sorted(author.roles)}
        return self.jobs.enqueue(author.user_id, TREND_TRAINING_KIND, parameters, self.clock())

    def run(self, job: Job, progress: ProgressReporter) -> UUID:
        symbol = str(job.parameters["symbol"])
        progress.report(5, "Lecture de l'historique")
        try:
            series = self.history.daily_series(symbol, TRAINING_SESSIONS)
        except SeriesNotFoundError as error:
            raise JobFailedError(
                f"L'instrument {symbol} n'existe pas ou n'est plus actif."
            ) from error
        except TrainingDataUnavailableError as error:
            raise JobFailedError(
                "L'historique est indisponible pour l'instant : relancez plus tard."
            ) from error
        dataset = self.sentiments.add_to(
            build_dataset(series.days, series.closes, series.volumes), symbol
        )
        try:
            evaluation = evaluate(
                dataset,
                lambda: all_models(self.seed),
                on_block=lambda code, done, total: progress.report(
                    10 + 60 * done // total,
                    f"Validation walk-forward : {LABELS[code]}, bloc {done + 1} sur {total}",
                ),
            )
        except ValueError as error:
            raise JobFailedError(
                f"Historique trop court pour {symbol} ({len(series.days)} séances) : "
                "il en faut au moins un an et demi."
            ) from error
        labelled = dataset.labelled_rows()
        fitted = {}
        for model in all_models(self.seed):
            progress.report(75, f"Entraînement final : {LABELS[model.code]}")
            model.fit(dataset, labelled)
            fitted[model.code] = model
        chosen = evaluation.chosen().code
        comparison = compare_sentiment(evaluation, dataset)
        progress.report(85, "Explication globale du modèle retenu")
        importance = global_importance(fitted[chosen], dataset, labelled, self.seed)
        intervals = {
            model.code: (model.final_interval().lower, model.final_interval().upper)
            for model in evaluation.models
        }
        scores = [
            AlgorithmScores(
                code=model.code,
                mean_absolute_error=model.scores.mean_absolute_error,
                direction_accuracy=model.scores.direction_accuracy,
                interval_coverage=model.scores.interval_coverage,
                predictions=model.scores.predictions,
            )
            for model in evaluation.models
        ]
        progress.report(90, "Enregistrement dans le registre des modèles")
        with self.engine.begin() as connection:
            version = self.models.next_version(connection, symbol)
        run_id = self.store.save(
            TrainingRecord(
                run_name=f"{symbol} v{version}",
                params={
                    "symbol": symbol,
                    "seed": str(self.seed),
                    "sessions": str(len(series.days)),
                    "min_train_rows": str(MIN_TRAIN_ROWS),
                    "refit_step": str(REFIT_STEP),
                    "chosen": chosen,
                    "sentiment_sessions": str(0 if comparison is None else comparison.sessions),
                    "sentiment_training_sessions": str(
                        0 if comparison is None else comparison.training_sessions
                    ),
                },
                metrics={
                    **{
                        f"{item.code}.{name}": value
                        for item in scores
                        for name, value in (
                            ("mae", item.mean_absolute_error),
                            ("direction", item.direction_accuracy),
                            ("couverture", item.interval_coverage),
                        )
                    },
                    **comparison_metrics(comparison),
                },
                tags={
                    "sources": ",".join(series.source_codes()),
                    "sentiment": "utilisé" if self.sentiments.is_used() else "écarté",
                    "journees_synthetiques": str(series.has_synthetic_days).lower(),
                    # ADR-020 D6 : un modèle entraîné sur Yahoo n'est pas pour une mise en ligne
                    "usage": "local, pédagogique, non commercial",
                },
            ),
            TrendBundle(
                fitted, intervals, evaluation.models[0].final_interval().level, chosen, self.seed
            ),
        )
        model_id = uuid4()
        with self.engine.begin() as connection:
            is_first = not self.models.has_active(connection, symbol)
            self.models.insert(
                connection,
                TrendModelVersion(
                    id=model_id,
                    symbol=symbol,
                    version=version,
                    is_active=is_first,
                    chosen_algorithm=chosen,
                    scores=scores,
                    global_importance=importance,
                    data_sources=series.used_sources(),
                    has_synthetic_days=series.has_synthetic_days,
                    first_day=date.fromisoformat(series.days[0]),
                    last_day=date.fromisoformat(series.days[-1]),
                    first_test_day=date.fromisoformat(evaluation.first_test_day),
                    last_test_day=date.fromisoformat(evaluation.last_test_day),
                    seed=self.seed,
                    mlflow_run_id=run_id,
                    trained_by=job.owner_id,
                    trained_at=self.clock(),
                    sentiment_comparison=comparison,
                ),
            )
            record_action(
                connection,
                Author(
                    AuthenticatedUser(
                        user_id=job.owner_id,
                        roles=frozenset(job.parameters.get("roles", [])),
                        permissions=frozenset(),
                        account_type=AccountType.COLLABORATOR,
                    ),
                    None,
                    self.clock(),
                ),
                "AI_MODEL_TRAINED",
                (TARGET, f"{symbol} v{version}"),
                {
                    "symbol": symbol,
                    "version": str(version),
                    "chosen": chosen,
                    "active": str(is_first).lower(),
                    "mlflowRun": run_id,
                },
            )
        return model_id
