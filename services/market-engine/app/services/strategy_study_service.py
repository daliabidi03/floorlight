"""Étudier la robustesse d'une stratégie (EXT-14, EXT-15, ADR-040 D2 et D3).

Deux calculs longs : un réglage jugé sur des séances mises de côté, et le rejeu d'une stratégie sur
200 historiques rééchantillonnés. Tous deux passent par `run_strategy`, donc par le même modèle
d'exécution que le backtest et le trading manuel.
"""

from collections.abc import Callable
from dataclasses import asdict, dataclass
from datetime import date, datetime
from decimal import Decimal
from typing import Any
from uuid import UUID, uuid4

import numpy as np

from app.domain.backtest.engine import DailyBar, InstrumentCosts, StrategyRun, run_strategy
from app.domain.backtest.library import find_template
from app.domain.backtest.metrics import compute_metrics
from app.domain.backtest.robustness import (
    PATH_COUNT,
    FloatArray,
    daily_moments,
    deflated_sharpe,
    fan_sentence,
    histogram_of,
    overfit_warning,
    parameter_grid,
    rank_of,
    resampled_bars,
    split_index,
)
from app.domain.backtest.rules import StrategyRules
from app.domain.backtest.uncertainty import (
    FEE_MULTIPLIERS,
    STRESSED_FEE_MULTIPLIER,
    calibrate_gbm,
    calibrate_merton,
    gbm_path_step,
    log_returns,
    loss_probability,
    merton_path_step,
    neighbour_settings,
    scaled_costs,
    simulated_bars,
    verdict_of,
    walk_forward_windows,
    worst_share_average,
)
from app.services.backtest_repository import StoredBacktest, StoredStrategy
from app.services.backtest_service import (
    MIN_TRADING_DAYS,
    BacktestRequest,
    BacktestService,
    StrategyChoice,
    costs_of,
)
from app.services.candle_repository import SYNTHETIC_SOURCE
from app.services.errors import NotFoundError, RuleViolationError
from app.services.strategy_study_repository import StrategyStudyRepository
from floorlight_jobs import Job, JobFailedError, JobRepository, ProgressReporter

TUNING_KIND = "strategy_tuning"
PATHS_KIND = "strategy_paths"
UNCERTAINTY_KIND = "strategy_uncertainty"
TUNING = "TUNING"
PATHS = "PATHS"
UNCERTAINTY = "UNCERTAINTY"
# Le test face à l'incertitude (EXT-35) : 100 histoires par méthode, trois méthodes
UNCERTAINTY_PATHS = 100
UNCERTAINTY_METHODS = {
    "BOOTSTRAP": ("Historiques rééchantillonnés par blocs", False),
    "GBM": ("Chemins GBM calibrés", True),
    "MERTON": ("Chemins de Merton à sauts calibrés", True),
}
UNCERTAINTY_SHARE = 75
DEFAULT_SEED = 20261107
HISTOGRAM_BINS = 12
TRADING_DAYS_PER_YEAR = 252
# Avancement : l'essai des réglages, puis la lecture unique des séances gardées
TUNING_START = 5
TUNING_SHARE = 80
UNSEEN_PROGRESS = 88
PATHS_SHARE = 90


class StudyNotFoundError(NotFoundError):
    def __init__(self) -> None:
        super().__init__("STUDY_NOT_FOUND", "Cette étude n'existe pas.")


class NothingToTuneError(RuleViolationError):
    def __init__(self) -> None:
        super().__init__("NOTHING_TO_TUNE", "Cette stratégie n'a aucun réglage à essayer.")


@dataclass(frozen=True, slots=True)
class StudyHistory:
    bars: list[DailyBar]
    first_index: int
    costs: InstrumentCosts
    currency: str
    sources: tuple[str, ...]

    @property
    def is_synthetic(self) -> bool:
        return SYNTHETIC_SOURCE in self.sources


@dataclass(frozen=True, slots=True)
class SampleMeasures:
    sessions: int
    total_return: float
    sharpe: float | None
    max_drawdown: float


def _history_request(
    symbol: str, first_day: date, last_day: date, capital: Decimal
) -> BacktestRequest:
    return BacktestRequest(
        symbol, first_day, last_day, capital, (StrategyChoice(template_id=None),)
    )


def _returns_of(run: StrategyRun, capital: Decimal) -> FloatArray:
    values = np.array([float(capital), *(float(point.value) for point in run.equity)])
    returns: FloatArray = values[1:] / values[:-1] - 1
    return returns


def _measures(capital: Decimal, run: StrategyRun) -> SampleMeasures:
    metrics = compute_metrics(capital, run)
    return SampleMeasures(
        metrics.trading_days, metrics.total_return, metrics.sharpe_ratio, metrics.max_drawdown
    )


def _drawdown_of(values: FloatArray) -> float:
    return float((1 - values / np.maximum.accumulate(values)).max())


class StrategyStudyService:
    def __init__(
        self,
        jobs: JobRepository,
        repository: StrategyStudyRepository,
        backtests: BacktestService,
        clock: Callable[[], datetime],
        seed: int = DEFAULT_SEED,
    ) -> None:
        self.jobs = jobs
        self.repository = repository
        self.backtests = backtests
        self.clock = clock
        self.seed = seed

    def start_tuning(
        self,
        owner_id: UUID,
        symbol: str,
        first_day: date,
        last_day: date,
        capital: Decimal,
        template_id: str,
    ) -> Job:
        template = find_template(template_id)
        if template is None or not template.parameters:
            raise NothingToTuneError
        self.backtests.executions.context_of(symbol)
        self.backtests.check_period(_history_request(symbol, first_day, last_day, capital))
        parameters = {
            "symbol": symbol,
            "first_day": first_day.isoformat(),
            "last_day": last_day.isoformat(),
            "capital": str(capital),
            "template_id": template_id,
        }
        return self.jobs.enqueue(owner_id, TUNING_KIND, parameters, self.clock())

    def _history(
        self, symbol: str, first_day: date, last_day: date, capital: Decimal
    ) -> StudyHistory:
        request = _history_request(symbol, first_day, last_day, capital)
        bars, sources = self.backtests.history_of(request)
        first_index = next(
            (index for index, bar in enumerate(bars) if bar.day >= first_day), len(bars)
        )
        sessions = len(bars) - first_index
        if sessions < MIN_TRADING_DAYS:
            raise JobFailedError(
                f"Seulement {sessions} séance(s) d'historique sur cette période ; "
                f"il en faut au moins {MIN_TRADING_DAYS}."
            )
        context = self.backtests.executions.context_of(symbol)
        return StudyHistory(
            bars,
            first_index,
            costs_of(context),
            context.instrument.currency,
            tuple(sorted(set(sources[first_index:]))),
        )

    def run_tuning(self, job: Job, progress: ProgressReporter) -> UUID:
        """F-EXT-01, F-EXT-02 : régler sur 80 % des séances, juger sur les 20 % restantes."""
        symbol = str(job.parameters["symbol"])
        first_day = date.fromisoformat(str(job.parameters["first_day"]))
        last_day = date.fromisoformat(str(job.parameters["last_day"]))
        capital = Decimal(str(job.parameters["capital"]))
        template_id = str(job.parameters["template_id"])
        template = find_template(template_id)
        if template is None:
            raise JobFailedError("Cette stratégie n'est plus dans la bibliothèque.")
        history = self._history(symbol, first_day, last_day, capital)
        bars, first_index, costs = history.bars, history.first_index, history.costs
        split = split_index(first_index, len(bars))
        seen = bars[:split]
        grid = parameter_grid(template.parameters)
        trials: list[tuple[dict[str, float], StrategyRun, float]] = []
        for index, values in enumerate(grid):
            progress.report(
                TUNING_START + TUNING_SHARE * index // len(grid),
                "Essai des réglages sur 80 % des séances",
            )
            try:
                rules = template.build(values)
            except ValueError:
                continue
            run = run_strategy(seen, first_index, rules, capital, costs)
            sharpe, _, _ = daily_moments(_returns_of(run, capital))
            trials.append((values, run, sharpe))
        if not trials:
            raise JobFailedError("Aucun réglage valable pour cette stratégie.")
        best_values, best_run, best_sharpe = max(trials, key=lambda item: item[2])
        progress.report(UNSEEN_PROGRESS, "Une seule lecture des séances mises de côté")
        unseen = run_strategy(bars, split, template.build(best_values), capital, costs)
        period = (bars[first_index].day, bars[-1].day)
        self.repository.record_trials(
            job.owner_id, symbol, period, template_id, [item[0] for item in trials], self.clock()
        )
        total_trials = self.repository.count_trials(job.owner_id, symbol, period, template_id)
        _, skewness, kurtosis = daily_moments(_returns_of(best_run, capital))
        deflated = deflated_sharpe(
            best_sharpe,
            total_trials,
            float(np.var([item[2] for item in trials])),
            len(best_run.equity),
            skewness,
            kurtosis,
        )
        seen_measures = _measures(capital, best_run)
        unseen_measures = _measures(capital, unseen)
        content = {
            "symbol": symbol,
            "currency": history.currency,
            "template_id": template_id,
            "strategy_name": template.name,
            "first_day": period[0].isoformat(),
            "split_day": bars[split].day.isoformat(),
            "last_day": period[1].isoformat(),
            "sources": list(history.sources),
            "is_synthetic": history.is_synthetic,
            "trials_in_study": len(trials),
            "total_trials": total_trials,
            "best_parameters": best_values,
            "parameter_labels": {item.name: item.label for item in template.parameters},
            "seen": asdict(seen_measures),
            "unseen": asdict(unseen_measures),
            "deflated_sharpe": deflated,
            "warning": overfit_warning(seen_measures.sharpe, unseen_measures.sharpe, deflated),
            "trials": [
                {"parameters": values, "annual_sharpe": sharpe * TRADING_DAYS_PER_YEAR**0.5}
                for values, _, sharpe in sorted(trials, key=lambda item: -item[2])
            ],
        }
        study_id = uuid4()
        name = f"Réglage de {template.name} sur {symbol}"
        self.repository.insert(study_id, job.owner_id, TUNING, name, content, self.clock())
        return study_id

    def start_paths(self, owner_id: UUID, backtest_id: UUID, strategy_key: str) -> Job:
        self._strategy(owner_id, backtest_id, strategy_key)
        parameters = {"backtest_id": str(backtest_id), "strategy_key": strategy_key}
        return self.jobs.enqueue(owner_id, PATHS_KIND, parameters, self.clock())

    def _strategy(
        self, owner_id: UUID, backtest_id: UUID, strategy_key: str
    ) -> tuple[StoredBacktest, StoredStrategy]:
        backtest = self.backtests.backtest(owner_id, backtest_id)
        strategy = next((item for item in backtest.strategies if item.key == strategy_key), None)
        if strategy is None:
            raise StudyNotFoundError
        return backtest, strategy

    def run_paths(self, job: Job, progress: ProgressReporter) -> UUID:
        """F-EXT-03 : la même stratégie, 200 histoires possibles, le même modèle d'exécution."""
        backtest, strategy = self._strategy(
            job.owner_id,
            UUID(str(job.parameters["backtest_id"])),
            str(job.parameters["strategy_key"]),
        )
        capital = backtest.initial_capital
        history = self._history(backtest.symbol, backtest.first_day, backtest.last_day, capital)
        bars, first_index, costs = history.bars, history.first_index, history.costs
        if [bar.day for bar in bars[first_index:]] != [point.day for point in strategy.equity]:
            raise JobFailedError("L'historique a changé depuis ce backtest : relancez-le d'abord.")
        random = np.random.default_rng(self.seed)
        curves: list[list[float]] = []
        for index in range(PATH_COUNT):
            progress.report(
                TUNING_START + PATHS_SHARE * index // PATH_COUNT,
                "Rejeu sur des historiques rééchantillonnés",
            )
            path = resampled_bars(bars, first_index, random)
            run = run_strategy(path, first_index, strategy.rules, capital, costs)
            curves.append([float(point.value) for point in run.equity])
        content = _paths_content(backtest, strategy, np.array(curves), self.seed)
        study_id = uuid4()
        name = f"{strategy.name} sur {backtest.symbol} : {PATH_COUNT} chemins"
        self.repository.insert(study_id, job.owner_id, PATHS, name, content, self.clock())
        return study_id

    def start_uncertainty(self, owner_id: UUID, backtest_id: UUID, strategy_key: str) -> Job:
        self._strategy(owner_id, backtest_id, strategy_key)
        parameters = {"backtest_id": str(backtest_id), "strategy_key": strategy_key}
        return self.jobs.enqueue(owner_id, UNCERTAINTY_KIND, parameters, self.clock())

    def run_uncertainty(self, job: Job, progress: ProgressReporter) -> UUID:
        """EXT-35 : la même stratégie, le même modèle d'exécution, sur d'autres histoires possibles,
        d'autres sous-périodes, d'autres frais et d'autres réglages, puis un verdict écrit."""
        backtest, strategy = self._strategy(
            job.owner_id,
            UUID(str(job.parameters["backtest_id"])),
            str(job.parameters["strategy_key"]),
        )
        capital = backtest.initial_capital
        history = self._history(backtest.symbol, backtest.first_day, backtest.last_day, capital)
        bars, first_index, costs = history.bars, history.first_index, history.costs
        if [bar.day for bar in bars[first_index:]] != [point.day for point in strategy.equity]:
            raise JobFailedError("L'historique a changé depuis ce backtest : relancez-le d'abord.")

        def final_return(
            path: list[DailyBar],
            rules: StrategyRules = strategy.rules,
            start: int = first_index,
            chosen_costs: InstrumentCosts = costs,
        ) -> float:
            run = run_strategy(path, start, rules, capital, chosen_costs)
            return float(run.equity[-1].value / capital) - 1 if run.equity else 0.0

        random = np.random.default_rng(self.seed)
        observed = log_returns(bars, first_index)
        gbm, merton = calibrate_gbm(observed), calibrate_merton(observed)
        draws: dict[str, Callable[[], list[DailyBar]]] = {
            "BOOTSTRAP": lambda: resampled_bars(bars, first_index, random),
            "GBM": lambda: simulated_bars(bars, first_index, gbm_path_step(gbm), random),
            "MERTON": lambda: simulated_bars(bars, first_index, merton_path_step(merton), random),
        }
        by_method: dict[str, FloatArray] = {}
        total = len(draws) * UNCERTAINTY_PATHS
        for position, (code, draw) in enumerate(draws.items()):
            values = []
            for index in range(UNCERTAINTY_PATHS):
                done = position * UNCERTAINTY_PATHS + index
                progress.report(
                    TUNING_START + UNCERTAINTY_SHARE * done // total,
                    UNCERTAINTY_METHODS[code][0],
                )
                values.append(final_return(draw()))
            by_method[code] = np.array(values)
        progress.report(TUNING_START + UNCERTAINTY_SHARE, "Sous-périodes, frais et réglages")
        folds = [
            (bars[start].day, bars[end - 1].day, final_return(bars[:end], start=start))
            for start, end in walk_forward_windows(first_index, len(bars))
        ]
        fees = [
            (multiplier, final_return(bars, chosen_costs=scaled_costs(costs, multiplier)))
            for multiplier in FEE_MULTIPLIERS
        ]
        template = find_template(strategy.template_id or "")
        neighbours = (
            []
            if template is None
            else [
                (label, value, final_return(bars, rules=template.build(values)))
                for label, value, values in neighbour_settings(
                    template, template.resolved(strategy.parameters)
                )
            ]
        )
        all_returns = np.concatenate(list(by_method.values()))
        verdict = verdict_of(
            all_returns,
            [value for _, _, value in folds],
            dict(fees)[STRESSED_FEE_MULTIPLIER],
            [value for _, _, value in neighbours],
        )
        content = {
            "symbol": backtest.symbol,
            "currency": backtest.currency,
            "strategy_name": strategy.name,
            "seed": self.seed,
            "sources": list(backtest.sources),
            "paths_per_method": UNCERTAINTY_PATHS,
            "actual_return": strategy.metrics.total_return,
            "loss_probability": loss_probability(all_returns),
            "worst_share_average": worst_share_average(all_returns),
            "percentiles": np.percentile(all_returns, [5, 50, 95]).tolist(),
            "returns": [asdict(bar) for bar in histogram_of(all_returns, HISTOGRAM_BINS)],
            "methods": [
                {
                    "code": code,
                    "label": UNCERTAINTY_METHODS[code][0],
                    "is_synthetic": UNCERTAINTY_METHODS[code][1],
                    "loss_probability": loss_probability(values),
                    "percentiles": np.percentile(values, [5, 50, 95]).tolist(),
                }
                for code, values in by_method.items()
            ],
            "calibration": {"gbm": asdict(gbm), "merton": asdict(merton)},
            "walk_forward": [
                {
                    "first_day": first.isoformat(),
                    "last_day": last.isoformat(),
                    "total_return": value,
                }
                for first, last, value in folds
            ],
            "fees": [
                {"multiplier": multiplier, "total_return": value} for multiplier, value in fees
            ],
            "neighbours": [
                {"label": label, "value": value, "total_return": result}
                for label, value, result in neighbours
            ],
            "verdict": {
                "is_robust": verdict.is_robust,
                "sentence": verdict.sentence,
                "criteria": [asdict(criterion) for criterion in verdict.criteria],
            },
        }
        study_id = uuid4()
        name = f"{strategy.name} sur {backtest.symbol} : face à l'incertitude"
        self.repository.insert(study_id, job.owner_id, UNCERTAINTY, name, content, self.clock())
        return study_id

    def studies(self, owner_id: UUID) -> list[dict[str, Any]]:
        return self.repository.list_of(owner_id)

    def study(self, owner_id: UUID, study_id: UUID, kind: str) -> dict[str, Any]:
        found = self.repository.find(study_id, owner_id)
        if found is None or found["kind"] != kind:
            raise StudyNotFoundError
        return found


def _paths_content(
    backtest: StoredBacktest, strategy: StoredStrategy, curves: FloatArray, seed: int
) -> dict[str, Any]:
    capital = float(backtest.initial_capital)
    returns: FloatArray = curves[:, -1] / capital - 1
    drawdowns = np.array([_drawdown_of(np.concatenate(([capital], line))) for line in curves])
    low, median, high = np.percentile(curves, [5, 50, 95], axis=0)
    actual = strategy.metrics.total_return
    return {
        "symbol": backtest.symbol,
        "currency": backtest.currency,
        "strategy_name": strategy.name,
        "paths": len(curves),
        "seed": seed,
        "days": [point.day.isoformat() for point in strategy.equity],
        "sources": list(backtest.sources),
        "low": low.tolist(),
        "median": median.tolist(),
        "high": high.tolist(),
        "actual": [float(point.value) for point in strategy.equity],
        "returns": [asdict(bar) for bar in histogram_of(returns, HISTOGRAM_BINS)],
        "drawdowns": [asdict(bar) for bar in histogram_of(drawdowns, HISTOGRAM_BINS)],
        "actual_return": actual,
        "actual_rank": rank_of(actual, returns),
        "sentence": fan_sentence(actual, returns),
    }
