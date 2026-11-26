"""Entraîner le modèle commun du score des actifs (IA-PRD-04, ADM-07, ADR-028 D9).

Un calcul long, comme la tendance : l'administrateur le demande, le worker le fait. Le panier est
lu instrument par instrument ; un instrument absent du catalogue est simplement écarté, et la
version dit lesquels elle a appris. La première version devient active ; les suivantes attendent
l'administrateur.
"""

from collections.abc import Callable
from datetime import date, datetime
from uuid import UUID, uuid4

from sqlalchemy import Engine

from app.domain.asset_score_model import AssetScoreMeasures, AssetScoreVersion
from app.domain.asset_scores import SCORE_BASKET, asset_rows, merged_panel
from app.domain.training_data import (
    DailySeries,
    DataSourceInfo,
    SeriesNotFoundError,
    TrainingDataSource,
    TrainingDataUnavailableError,
)
from app.ml.asset_score_models import (
    MIN_TRAIN_DAYS,
    REFIT_DAYS,
    TooFewSessionsError,
    evaluate_panel,
    fit_bundle,
    global_importance,
)
from app.ml.model_store import ModelStore, TrainingRecord
from app.services.asset_score_repository import AssetScoreRepository
from floorlight_audit import Author, record_action
from floorlight_auth import AccountType, AuthenticatedUser
from floorlight_jobs import Job, JobFailedError, JobRepository, ProgressReporter

ASSET_SCORE_TRAINING_KIND = "asset_score_training"
TRAINING_SESSIONS = 1260
DEFAULT_SEED = 20261105
TARGET = "ASSET_SCORE_MODEL"
MIN_BASKET = 3


def _unique_sources(series: list[DailySeries]) -> list[DataSourceInfo]:
    found = {info.code: info for item in series for info in item.used_sources()}
    return [found[code] for code in sorted(found)]


def _is_same_training(
    version: AssetScoreVersion,
    symbols: list[str],
    first_day: date,
    last_day: date,
    seed: int,
    measures: AssetScoreMeasures,
    risk_importance: dict[str, float],
    return_importance: dict[str, float],
) -> bool:
    """Vrai si un entraînement redonne exactement une version : mêmes instruments, même période,
    même graine, mêmes mesures et mêmes explications (le calcul est déterministe)."""
    return (
        version.symbols == symbols
        and (version.first_day, version.last_day) == (first_day, last_day)
        and version.seed == seed
        and version.scores == measures
        and version.risk_importance == risk_importance
        and version.return_importance == return_importance
    )


class AssetScoreTrainingService:
    def __init__(
        self,
        engine: Engine,
        jobs: JobRepository,
        history: TrainingDataSource,
        store: ModelStore,
        models: AssetScoreRepository,
        clock: Callable[[], datetime],
        seed: int = DEFAULT_SEED,
    ) -> None:
        self.engine = engine
        self.jobs = jobs
        self.history = history
        self.store = store
        self.models = models
        self.clock = clock
        self.seed = seed

    def enqueue(self, author: AuthenticatedUser) -> Job:
        parameters = {"roles": sorted(author.roles)}
        return self.jobs.enqueue(
            author.user_id, ASSET_SCORE_TRAINING_KIND, parameters, self.clock()
        )

    def _read_basket(self, progress: ProgressReporter) -> list[DailySeries]:
        series = []
        for number, symbol in enumerate(SCORE_BASKET):
            progress.report(
                2 + 28 * number // len(SCORE_BASKET),
                f"Lecture de l'historique : {symbol}",
            )
            try:
                series.append(self.history.daily_series(symbol, TRAINING_SESSIONS))
            except SeriesNotFoundError:
                continue
            except TrainingDataUnavailableError as error:
                raise JobFailedError(
                    "L'historique est indisponible pour l'instant : relancez plus tard."
                ) from error
        if len(series) < MIN_BASKET:
            raise JobFailedError(
                f"Trop peu d'instruments du panier ont un historique ({len(series)}) : "
                f"il en faut au moins {MIN_BASKET}."
            )
        return series

    def run(self, job: Job, progress: ProgressReporter) -> UUID:
        series = self._read_basket(progress)
        panel = merged_panel(
            [asset_rows(item.symbol, item.days, item.closes, item.volumes) for item in series]
        )
        try:
            evaluation = evaluate_panel(
                panel,
                self.seed,
                on_block=lambda done, total: progress.report(
                    30 + 45 * done // total, f"Validation qui avance : bloc {done + 1} sur {total}"
                ),
            )
        except TooFewSessionsError as error:
            raise JobFailedError(
                "Historique trop court : il faut plus de deux ans de séances communes."
            ) from error
        progress.report(80, "Entraînement final sur tout le panier")
        bundle = fit_bundle(panel, evaluation, self.seed)
        progress.report(88, "Explication globale des deux modèles")
        risk_importance = global_importance(bundle.risk_model, panel, self.seed)
        return_importance = global_importance(bundle.return_model, panel, self.seed)
        measures = AssetScoreMeasures(
            risk_error=evaluation.risk.mean_absolute_error,
            risk_baseline_error=evaluation.risk.baseline_error,
            return_error=evaluation.performance.mean_absolute_error,
            return_baseline_error=evaluation.performance.baseline_error,
            direction_accuracy=evaluation.direction_accuracy,
            predictions=evaluation.predictions,
        )
        symbols = [item.symbol for item in series]
        has_synthetic_days = any(item.has_synthetic_days for item in series)
        first_day = date.fromisoformat(min(item.days[0] for item in series))
        last_day = date.fromisoformat(max(item.days[-1] for item in series))
        same = self.models.latest()
        if same is not None and _is_same_training(
            same,
            symbols,
            first_day,
            last_day,
            self.seed,
            measures,
            risk_importance,
            return_importance,
        ):
            # Mêmes données, mêmes réglages, mêmes chiffres : la version existe déjà (EXT-242 ;
            # 136 versions identiques s'étaient accumulées, une à chaque série de parcours)
            progress.report(100, f"Aucune nouvelle version : identique à la v{same.version}")
            return same.id
        progress.report(92, "Enregistrement dans le registre des modèles")
        with self.engine.begin() as connection:
            version = self.models.next_version(connection)
        run_id = self.store.save_asset_scores(
            TrainingRecord(
                run_name=f"Score des actifs v{version}",
                params={
                    "seed": str(self.seed),
                    "instruments": ",".join(symbols),
                    "min_train_days": str(MIN_TRAIN_DAYS),
                    "refit_days": str(REFIT_DAYS),
                },
                metrics={
                    "risque.mae": measures.risk_error,
                    "risque.reference_mae": measures.risk_baseline_error,
                    "rendement.mae": measures.return_error,
                    "rendement.reference_mae": measures.return_baseline_error,
                    "rendement.direction": measures.direction_accuracy,
                },
                tags={
                    "sources": ",".join(
                        sorted({code for s in series for code in s.source_codes()})
                    ),
                    "journees_synthetiques": str(has_synthetic_days).lower(),
                    "usage": "local, pédagogique, non commercial",
                },
            ),
            bundle,
        )
        model_id = uuid4()
        with self.engine.begin() as connection:
            is_first = not self.models.has_active(connection)
            self.models.insert(
                connection,
                AssetScoreVersion(
                    id=model_id,
                    version=version,
                    is_active=is_first,
                    scores=measures,
                    risk_importance=risk_importance,
                    return_importance=return_importance,
                    symbols=symbols,
                    data_sources=_unique_sources(series),
                    has_synthetic_days=has_synthetic_days,
                    first_day=first_day,
                    last_day=last_day,
                    first_test_day=date.fromisoformat(evaluation.first_test_day),
                    last_test_day=date.fromisoformat(evaluation.last_test_day),
                    seed=self.seed,
                    mlflow_run_id=run_id,
                    trained_by=job.owner_id,
                    trained_at=self.clock(),
                ),
            )
            self.models.archive_older(connection)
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
                (TARGET, f"Score des actifs v{version}"),
                {"version": str(version), "active": str(is_first).lower(), "mlflowRun": run_id},
            )
        return model_id
