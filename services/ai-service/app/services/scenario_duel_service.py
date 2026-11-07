"""Le duel contre l'agent sur une crise réelle (EXT-02, ADR-040 D8).

L'agent apprend sur les séances d'avant la crise, jamais sur la crise elle-même, puis décide séance
par séance avec le code de l'agent de trading : mêmes variables, mêmes coûts d'exécution. Il joue
une fois par crise ; tous les joueurs affrontent la même partie.
"""

from collections.abc import Callable
from dataclasses import asdict, dataclass
from datetime import date, datetime
from typing import Any, Protocol
from uuid import UUID

import numpy as np
import numpy.typing as npt

from app.domain.scenario_duel import (
    PLAYER,
    DuelContext,
    DuelRefusedError,
    DuelRunNotFoundError,
    agent_sentence,
    duel_sentence,
    ranking,
)
from app.domain.trading_agent import (
    ACTION_LABELS,
    buy_and_hold_positions,
    decision_reasons,
    performance_of,
    value_curve,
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
    read_decisions,
    split_market,
    train_model,
)
from app.ml.trading_environment import cost_ratios_of
from app.services.errors import NotFoundError, ServiceError, UnavailableError
from app.services.scenario_duel_repository import ScenarioDuelRepository
from app.services.sentiment_repository import SentimentRepository
from floorlight_auth import AuthenticatedUser
from floorlight_execution_model import AssetClass
from floorlight_jobs import Job, JobFailedError, JobRepository, ProgressReporter

FloatArray = npt.NDArray[np.float64]

SCENARIO_DUEL_KIND = "scenario_duel"
AGENT_EXPERIMENT = "floorlight-agent"
ALGORITHM = AgentAlgorithm.PPO
AGENT_NAME = "L'agent PPO"
PASSIVE_NAME = "Investisseur passif"
# Tout l'historique disponible : l'agent doit pouvoir lire les années d'avant 2008
SESSIONS_READ = 6_000
MIN_TRAIN_SESSIONS = 252
DEFAULT_SEED = 20261106
VOLATILITY_COLUMN = ALL_FEATURE_NAMES.index("volatilite_20j")
PROGRESS_TRAINING_START = 15
PROGRESS_TRAINING_SPAN = 70
ACTION_NAMES = {action.name: label for action, label in ACTION_LABELS.items()}
SYNTHETIC_SOURCE = "SYNTHETIC"


class DuelContextSource(Protocol):
    def duel_context(self, owner_id: UUID, run_id: UUID) -> DuelContext: ...


class DuelNotFoundError(NotFoundError):
    def __init__(self) -> None:
        super().__init__("DUEL_NOT_FOUND", "Aucun duel pour cette partie.")


class DuelNotPossibleError(ServiceError):
    status = 422
    title = "Duel impossible"

    def __init__(self, detail: str) -> None:
        super().__init__("DUEL_NOT_POSSIBLE", detail)


class DuelSourceUnavailableError(UnavailableError):
    def __init__(self) -> None:
        super().__init__("DUEL_UNAVAILABLE", "Le moteur de marché ne répond pas pour le moment.")


@dataclass(frozen=True)
class DuelView:
    context: DuelContext
    play: dict[str, Any]


def _trade_line(day: str, close: float, choice: AgentChoice) -> dict[str, Any]:
    return {
        "day": day,
        "close": close,
        "action": ACTION_NAMES[choice.action.name],
        "confidence": choice.confidence,
        "why": decision_reasons(choice.contributions),
    }


class ScenarioDuelService:
    def __init__(
        self,
        jobs: JobRepository,
        history: TrainingDataSource,
        contexts: DuelContextSource,
        sentiments: SentimentRepository,
        store: ModelStore,
        repository: ScenarioDuelRepository,
        clock: Callable[[], datetime],
        seed: int = DEFAULT_SEED,
        training_steps: int = TRAINING_STEPS,
    ) -> None:
        self.jobs = jobs
        self.history = history
        self.contexts = contexts
        self.sentiments = sentiments
        self.store = store
        self.repository = repository
        self.clock = clock
        self.seed = seed
        self.training_steps = training_steps

    def _context(self, owner_id: UUID, run_id: UUID) -> DuelContext:
        try:
            return self.contexts.duel_context(owner_id, run_id)
        except DuelRunNotFoundError as error:
            raise DuelNotFoundError from error
        except DuelRefusedError as error:
            raise DuelNotPossibleError(str(error)) from error
        except TrainingDataUnavailableError as error:
            raise DuelSourceUnavailableError from error

    def enqueue(self, author: AuthenticatedUser, run_id: UUID) -> Job:
        self._context(author.user_id, run_id)
        return self.jobs.enqueue(
            author.user_id, SCENARIO_DUEL_KIND, {"run_id": str(run_id)}, self.clock()
        )

    def run(self, job: Job, progress: ProgressReporter) -> UUID:
        run_id = UUID(str(job.parameters["run_id"]))
        try:
            context = self.contexts.duel_context(job.owner_id, run_id)
        except (DuelRunNotFoundError, DuelRefusedError, TrainingDataUnavailableError) as error:
            raise JobFailedError("Cette partie ne peut pas être lue pour l'instant.") from error
        if self.repository.find(context.code) is None:
            self.repository.insert(context.code, self._play(context, progress), self.clock())
        return run_id

    def duel(self, author: AuthenticatedUser, run_id: UUID) -> DuelView | None:
        """Vide tant que l'agent n'a pas joué cette crise : le duel reste à lancer."""
        context = self._context(author.user_id, run_id)
        play = self.repository.find(context.code)
        return None if play is None else DuelView(context, play)

    def _series(self, symbol: str) -> DailySeries:
        try:
            return self.history.daily_series(symbol, SESSIONS_READ)
        except (SeriesNotFoundError, TrainingDataUnavailableError) as error:
            raise JobFailedError("L'historique est indisponible pour l'instant.") from error

    def _play(self, context: DuelContext, progress: ProgressReporter) -> dict[str, Any]:
        progress.report(5, "Lecture de l'historique d'avant la crise")
        series = self._series(context.symbol)
        kept = [index for index, day in enumerate(series.days) if day <= context.last_day]
        days = [series.days[index] for index in kept]
        closes_all = [series.closes[index] for index in kept]
        volumes_all = [series.volumes[index] for index in kept]
        sessions = sum(1 for day in days if day >= context.first_day)
        if sessions == 0 or len(days) < WARM_UP + MIN_TRAIN_SESSIONS + sessions:
            raise JobFailedError("Trop peu de séances avant cette crise pour entraîner l'agent.")
        if any(series.sources[index] == SYNTHETIC_SOURCE for index in kept):
            raise JobFailedError("L'agent ne s'entraîne pas sur un historique synthétique ici.")
        dataset = self.sentiments.add_to(
            build_dataset(days, closes_all, volumes_all), context.symbol
        )
        closes = np.asarray(closes_all[WARM_UP:], dtype=np.float64)
        volumes = np.asarray(volumes_all[WARM_UP:], dtype=np.float64)
        raw = np.hstack([dataset.features, dataset.sentiments])
        costs = cost_ratios_of(AssetClass.EQUITY, closes, volumes, raw[:, VOLATILITY_COLUMN])
        split = split_market(closes, raw, costs, sessions)
        progress.report(PROGRESS_TRAINING_START, "Entraînement sur les séances d'avant la crise")
        model = train_model(
            ALGORITHM,
            split.train,
            self.seed,
            self.training_steps,
            lambda done: progress.report(
                PROGRESS_TRAINING_START + int(PROGRESS_TRAINING_SPAN * done),
                "Entraînement sur les séances d'avant la crise",
            ),
        )
        progress.report(85, "L'agent joue la crise, séance par séance")
        choices = read_decisions(
            model,
            split.test,
            ALL_FEATURE_NAMES,
            raw[-sessions:],
            split.train.features,
            self.seed,
        )
        test_days = dataset.days[-sessions:]
        return self._content(context, test_days, days, split.test.closes, split, choices)

    def _content(
        self,
        context: DuelContext,
        test_days: list[str],
        days: list[str],
        closes: FloatArray,
        split: Any,
        choices: list[AgentChoice],
    ) -> dict[str, Any]:
        invested = np.asarray([choice.is_invested for choice in choices], dtype=np.bool_)
        held = buy_and_hold_positions(len(choices))
        values = value_curve(closes, invested, split.test.cost_ratios)
        held_values = value_curve(closes, held, split.test.cost_ratios)
        performance = performance_of(values, invested)
        changes = [
            _trade_line(day, float(close), choice)
            for index, (day, close, choice) in enumerate(
                zip(test_days, closes, choices, strict=True)
            )
            if choice.is_invested != (index > 0 and choices[index - 1].is_invested)
        ]
        self.store.save_measures(
            TrainingRecord(
                run_name=f"duel-{context.code}",
                params={
                    "algorithme": ALGORITHM.value,
                    "scenario": context.code,
                    "instrument": context.symbol,
                    "graine": str(self.seed),
                    "pas_entrainement": str(self.training_steps),
                },
                metrics={
                    "rendement_agent": performance.total_return,
                    "rendement_achat_conserve": float(held_values[-1] - 1),
                    "baisse_max_agent": performance.max_drawdown,
                },
                tags={"exigence": "EXT-02"},
            ),
            AGENT_EXPERIMENT,
        )
        return {
            "algorithm": ALGORITHM.value,
            "symbol": context.symbol,
            "seed": self.seed,
            "training_steps": self.training_steps,
            "train_last_day": days[-len(choices) - 1],
            "total_return": performance.total_return,
            "max_drawdown": performance.max_drawdown,
            "trades": performance.trades,
            "exposure": performance.exposure,
            "changes": changes,
        }


def standings_of(view: DuelView) -> list[dict[str, Any]]:
    context = view.context
    agent_return = float(view.play["total_return"])
    agent_value = context.capital * (1 + agent_return)
    return [
        asdict(item)
        for item in ranking(
            [
                (PLAYER, context.player_value, context.player_return),
                (AGENT_NAME, agent_value, agent_return),
                (PASSIVE_NAME, context.reference_value, context.reference_return),
            ]
        )
    ]


def debrief_of(view: DuelView) -> list[str]:
    return [
        duel_sentence(view.context.player_return, float(view.play["total_return"]), AGENT_NAME),
        agent_sentence(int(view.play["trades"]), float(view.play["exposure"]), AGENT_NAME),
    ]


def first_day_of(view: DuelView) -> date:
    return date.fromisoformat(view.context.first_day)
