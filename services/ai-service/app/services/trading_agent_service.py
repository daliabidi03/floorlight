"""Entraîner l'agent de trading et lire ses décisions (IA-AGT-01 à 04, ADR-028 D13).

Un calcul long, fait par le worker. L'agent apprend sur les séances anciennes, puis ses décisions
sont lues sur la dernière année, qu'il n'a jamais vue, et comparées à l'achat conservé et au
croisement de moyennes, avec les mêmes coûts d'exécution. Le résultat est figé : le journal montré
est celui qui a été décidé. L'avis de l'utilisateur vit à côté, sans le toucher.
"""

from collections.abc import Callable
from dataclasses import replace
from datetime import date, datetime
from typing import Any
from uuid import UUID, uuid4

import numpy as np
import numpy.typing as npt

from app.domain.market_signals import Regime, regimes_by_day
from app.domain.trading_agent import (
    ACTION_LABELS,
    EXPLANATION_METHOD,
    FEATURE_LABELS,
    REGIME_LABELS,
    STRATEGY_OF_REGIME,
    Performance,
    buy_and_hold_positions,
    crossover_positions,
    decision_reasons,
    performance_of,
    value_curve,
)
from app.domain.trading_agent_run import (
    AgentRun,
    ComparisonLine,
    Curves,
    DecisionLine,
    ImportanceLine,
    ReasonLine,
    RegimeLine,
    SourceLine,
)
from app.domain.training_data import (
    DailySeries,
    SeriesNotFoundError,
    TrainingDataSource,
    TrainingDataUnavailableError,
)
from app.domain.trend_features import ALL_FEATURE_NAMES, WARM_UP, build_dataset
from app.ml.model_store import ModelStore, TrainingRecord
from app.ml.trading_agent import (
    TRAINING_STEPS,
    AgentAlgorithm,
    AgentChoice,
    SplitMarket,
    read_decisions,
    split_market,
    train_model,
)
from app.ml.trading_environment import cost_ratios_of
from app.services.errors import NotFoundError, ServiceError, UnavailableError
from app.services.sentiment_repository import SentimentRepository
from app.services.trading_agent_repository import TradingAgentRepository
from floorlight_auth import AuthenticatedUser
from floorlight_execution_model import AssetClass
from floorlight_jobs import Job, JobFailedError, JobRepository, ProgressReporter

FloatArray = npt.NDArray[np.float64]

AGENT_TRAINING_KIND = "agent_training"
AGENT_EXPERIMENT = "floorlight-agent"
# Cinq ans lus ; la dernière année n'est jamais vue à l'entraînement
SESSIONS_READ = 1260
TEST_SESSIONS = 252
MIN_TRAIN_SESSIONS = 252
EXISTENCE_CHECK_SESSIONS = 2
DEFAULT_SEED = 20261106
VOLATILITY_COLUMN = ALL_FEATURE_NAMES.index("volatilite_20j")
PROGRESS_TRAINING_START = 15
PROGRESS_TRAINING_SPAN = 70
ACTION_NAMES = {action.name: label for action, label in ACTION_LABELS.items()}


class UnknownInstrumentError(NotFoundError):
    def __init__(self, symbol: str) -> None:
        super().__init__("INSTRUMENT_NOT_FOUND", f"L'instrument {symbol} n'existe pas.")


class NotTradableError(ServiceError):
    def __init__(self, symbol: str) -> None:
        super().__init__(
            "INSTRUMENT_NOT_TRADABLE",
            f"{symbol} est un indice : il se suit, mais il ne se négocie pas.",
        )


class HistoryUnavailableError(UnavailableError):
    def __init__(self) -> None:
        super().__init__(
            "HISTORY_UNAVAILABLE",
            "L'historique est indisponible pour l'instant : relancez plus tard.",
        )


class AgentRunNotFoundError(NotFoundError):
    def __init__(self) -> None:
        super().__init__("AGENT_RUN_NOT_FOUND", "Cet entraînement n'existe pas.")


class DecisionNotFoundError(NotFoundError):
    def __init__(self) -> None:
        super().__init__("AGENT_DECISION_NOT_FOUND", "L'agent n'a rien décidé ce jour-là.")


def _is_tradable(asset_class: str) -> bool:
    return asset_class in set(AssetClass)


def _comparison_line(code: str, label: str, result: Performance) -> ComparisonLine:
    return ComparisonLine(
        code,
        label,
        result.total_return,
        result.annual_volatility,
        result.sharpe,
        result.max_drawdown,
        result.trades,
        result.exposure,
    )


def _regime_lines(
    days: list[str], invested: npt.NDArray[np.bool_], regime_of: dict[str, Regime]
) -> list[RegimeLine]:
    """Ce que l'agent a fait dans chaque régime rencontré : sa part de séances investies."""
    lines = []
    for regime in Regime:
        rows = [row for row, day in enumerate(days) if regime_of.get(day) is regime]
        if rows:
            lines.append(
                RegimeLine(
                    regime.value,
                    REGIME_LABELS[regime],
                    len(rows),
                    float(invested[rows].mean()),
                    STRATEGY_OF_REGIME[regime],
                )
            )
    return lines


def _importance(choices: list[AgentChoice]) -> list[ImportanceLine]:
    """L'explication globale : le poids moyen de chaque variable sur toute la période de test."""
    names = [part.feature for part in choices[0].contributions]
    effects = np.abs(
        np.asarray([[part.effect for part in choice.contributions] for choice in choices])
    ).mean(axis=0)
    ordered = sorted(zip(names, effects, strict=True), key=lambda item: -item[1])
    return [ImportanceLine(name, FEATURE_LABELS[name], float(value)) for name, value in ordered]


def _decision_line(
    day: str, close: float, choice: AgentChoice, regime: Regime | None
) -> DecisionLine:
    return DecisionLine(
        day=day,
        close=close,
        action=choice.action.name,
        is_invested=choice.is_invested,
        confidence=choice.confidence,
        regime=None if regime is None else regime.value,
        why=decision_reasons(choice.contributions),
        base_confidence=choice.base_confidence,
        reasons=[
            ReasonLine(part.feature, FEATURE_LABELS[part.feature], part.value, part.effect)
            for part in sorted(choice.contributions, key=lambda item: -abs(item.effect))
        ],
        lime_weights=[
            ImportanceLine(name, FEATURE_LABELS[name], weight)
            for name, weight in choice.lime_weights.items()
        ],
    )


class TradingAgentService:
    def __init__(
        self,
        jobs: JobRepository,
        history: TrainingDataSource,
        sentiments: SentimentRepository,
        store: ModelStore,
        repository: TradingAgentRepository,
        clock: Callable[[], datetime],
        seed: int = DEFAULT_SEED,
        training_steps: int = TRAINING_STEPS,
    ) -> None:
        self.jobs = jobs
        self.history = history
        self.sentiments = sentiments
        self.store = store
        self.repository = repository
        self.clock = clock
        self.seed = seed
        self.training_steps = training_steps

    def enqueue(self, author: AuthenticatedUser, symbol: str, algorithm: AgentAlgorithm) -> Job:
        try:
            series = self.history.daily_series(symbol, EXISTENCE_CHECK_SESSIONS)
        except SeriesNotFoundError as error:
            raise UnknownInstrumentError(symbol) from error
        except TrainingDataUnavailableError as error:
            raise HistoryUnavailableError from error
        if not _is_tradable(series.asset_class):
            raise NotTradableError(symbol)
        return self.jobs.enqueue(
            author.user_id,
            AGENT_TRAINING_KIND,
            {"symbol": symbol, "algorithm": algorithm.value},
            self.clock(),
        )

    def _series(self, symbol: str) -> DailySeries:
        try:
            return self.history.daily_series(symbol, SESSIONS_READ)
        except SeriesNotFoundError as error:
            raise JobFailedError(f"L'instrument {symbol} n'existe plus.") from error
        except TrainingDataUnavailableError as error:
            raise JobFailedError(
                "L'historique est indisponible pour l'instant : relancez plus tard."
            ) from error

    def run(self, job: Job, progress: ProgressReporter) -> UUID:
        symbol = str(job.parameters["symbol"])
        algorithm = AgentAlgorithm(str(job.parameters["algorithm"]))
        progress.report(5, "Lecture de l'historique")
        series = self._series(symbol)
        if len(series.days) < WARM_UP + MIN_TRAIN_SESSIONS + TEST_SESSIONS:
            raise JobFailedError(
                f"Trop peu de séances pour {symbol} : il en faut deux ans au moins."
            )
        dataset = self.sentiments.add_to(
            build_dataset(series.days, series.closes, series.volumes), symbol
        )
        closes = np.asarray(series.closes[WARM_UP:], dtype=np.float64)
        volumes = np.asarray(series.volumes[WARM_UP:], dtype=np.float64)
        raw = np.hstack([dataset.features, dataset.sentiments])
        costs = cost_ratios_of(
            AssetClass(series.asset_class), closes, volumes, raw[:, VOLATILITY_COLUMN]
        )
        split = split_market(closes, raw, costs, TEST_SESSIONS)
        progress.report(PROGRESS_TRAINING_START, f"Entraînement de {algorithm.value}")
        model = train_model(
            algorithm,
            split.train,
            self.seed,
            self.training_steps,
            lambda done: progress.report(
                PROGRESS_TRAINING_START + int(PROGRESS_TRAINING_SPAN * done),
                f"Entraînement de {algorithm.value}",
            ),
        )
        progress.report(85, "Lecture et explication des décisions sur la dernière année")
        choices = read_decisions(
            model,
            split.test,
            ALL_FEATURE_NAMES,
            raw[-TEST_SESSIONS:],
            split.train.features,
            self.seed,
        )
        run = self._result(job, series, dataset.days, algorithm, split, choices)
        progress.report(95, "Enregistrement")
        model_run_id = self.store.save_measures(self._record(run), AGENT_EXPERIMENT)
        run = replace(run, model_run_id=model_run_id)
        self.repository.insert(run, job.owner_id, self.clock())
        return run.id

    def _result(
        self,
        job: Job,
        series: DailySeries,
        days: list[str],
        algorithm: AgentAlgorithm,
        split: SplitMarket,
        choices: list[AgentChoice],
    ) -> AgentRun:
        test = split.test
        test_days = days[-TEST_SESSIONS:]
        first_test = len(days) - TEST_SESSIONS
        invested = np.asarray([choice.is_invested for choice in choices], dtype=np.bool_)
        held = buy_and_hold_positions(TEST_SESSIONS)
        all_closes = np.asarray(series.closes, dtype=np.float64)
        crossing = crossover_positions(
            all_closes, first_test + WARM_UP, first_test + WARM_UP + TEST_SESSIONS
        )
        agent_values = value_curve(test.closes, invested, test.cost_ratios)
        held_values = value_curve(test.closes, held, test.cost_ratios)
        crossing_values = value_curve(test.closes, crossing, test.cost_ratios)
        regime_of = {item.day: item.regime for item in regimes_by_day(series.days, series.closes)}
        current = regime_of.get(test_days[-1])
        return AgentRun(
            uses_sentiment=self.sentiments.is_used(),
            explanation_method=EXPLANATION_METHOD,
            id=uuid4(),
            symbol=series.symbol,
            algorithm=algorithm.value,
            currency=series.currency,
            computed_at=self.clock().isoformat(),
            seed=self.seed,
            training_steps=self.training_steps,
            train_first_day=days[0],
            train_last_day=days[first_test - 1],
            test_first_day=test_days[0],
            test_last_day=test_days[-1],
            is_synthetic=series.has_synthetic_days,
            average_cost_ratio=float(test.cost_ratios.mean()),
            current_regime=None if current is None else current.value,
            current_regime_label=None if current is None else REGIME_LABELS[current],
            proposed_strategy=None if current is None else STRATEGY_OF_REGIME[current],
            comparison=[
                _comparison_line(
                    "AGENT", f"Agent {algorithm.value}", performance_of(agent_values, invested)
                ),
                _comparison_line(
                    "BUY_AND_HOLD", "Achat conservé", performance_of(held_values, held)
                ),
                _comparison_line(
                    "CROSSOVER",
                    "Croisement de moyennes",
                    performance_of(crossing_values, crossing),
                ),
            ],
            regimes=_regime_lines(test_days, invested, regime_of),
            importance=_importance(choices),
            curves=Curves(
                test_days,
                agent_values.tolist(),
                held_values.tolist(),
                crossing_values.tolist(),
            ),
            decisions=[
                _decision_line(day, float(close), choice, regime_of.get(day))
                for day, close, choice in zip(test_days, test.closes, choices, strict=True)
            ],
            sources=[
                SourceLine(item.code, item.name, item.url, item.licence)
                for item in series.source_infos
            ],
        )

    def _record(self, run: AgentRun) -> TrainingRecord:
        agent, held, crossing = run.comparison
        return TrainingRecord(
            run_name=f"agent-{run.symbol}-{run.algorithm}",
            params={
                "algorithme": run.algorithm,
                "instrument": run.symbol,
                "graine": str(run.seed),
                "pas_entrainement": str(run.training_steps),
            },
            metrics={
                "rendement_agent": agent.total_return,
                "sharpe_agent": agent.sharpe,
                "baisse_max_agent": agent.max_drawdown,
                "rendement_achat_conserve": held.total_return,
                "sharpe_achat_conserve": held.sharpe,
                "rendement_croisement": crossing.total_return,
                "sharpe_croisement": crossing.sharpe,
            },
            tags={"exigence": "IA-AGT-01"},
        )

    def runs(self, author: AuthenticatedUser) -> list[dict[str, Any]]:
        return self.repository.list_of(author.user_id)

    def recent_runs(self) -> list[dict[str, Any]]:
        return self.repository.recent()

    def run_of(self, author: AuthenticatedUser, run_id: UUID) -> dict[str, Any]:
        content = self.repository.find(run_id, author.user_id)
        if content is None:
            raise AgentRunNotFoundError
        reviews = self.repository.reviews_of(run_id)
        for decision in content["decisions"]:
            decision["review"] = reviews.get(decision["day"])
        return content

    def review(self, author: AuthenticatedUser, run_id: UUID, day: date, verdict: str) -> None:
        content = self.repository.find(run_id, author.user_id)
        if content is None:
            raise AgentRunNotFoundError
        if day.isoformat() not in {item["day"] for item in content["decisions"]}:
            raise DecisionNotFoundError
        self.repository.review(run_id, day, verdict, self.clock())
