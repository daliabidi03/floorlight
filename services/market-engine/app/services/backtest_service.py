"""Backtests (ANA-03, ANA-04, ANA-05 ; ADR-021) : la demande est vérifiée par l'API puis mise en
file ; le worker `market-jobs` la calcule et enregistre le résultat, que son propriétaire relit.

Le calcul utilise l'historique journalier de l'instrument (réel s'il a été importé, sinon
synthétique, et dit comme tel) et le modèle d'exécution du trading manuel, avec les paramètres du
moment de sa classe d'actif, dont la version est enregistrée avec le résultat.
"""

from collections.abc import Callable
from dataclasses import dataclass, field
from datetime import UTC, date, datetime, time, timedelta
from decimal import Decimal
from typing import Any
from uuid import UUID, uuid4

from app.domain.backtest.engine import DailyBar, InstrumentCosts, run_strategy
from app.domain.backtest.library import BUY_AND_HOLD, TEMPLATES, StrategyTemplate, find_template
from app.domain.backtest.metrics import compute_metrics
from app.domain.backtest.performance import measure_performance
from app.domain.backtest.rules import StrategyRules, first_duplicate, with_common_protections
from app.domain.candles import CandleSeries, Timeframe
from app.services.backtest_codec import rules_from_json, rules_to_json
from app.services.backtest_repository import (
    BacktestRepository,
    BacktestSummary,
    StoredBacktest,
    StoredStrategy,
)
from app.services.candle_repository import SYNTHETIC_SOURCE, CandleRepository, HistoryRange
from app.services.errors import NotFoundError, RuleViolationError
from app.services.execution_service import ExecutionContext, ExecutionService
from app.services.strategy_study_repository import StrategyStudyRepository
from floorlight_execution_model import MODEL_VERSION
from floorlight_jobs import Job, JobFailedError, JobRepository, ProgressReporter

BACKTEST_KIND = "backtest"
# Mes analyses montre les derniers calculs ; les plus anciens restent dans leurs résultats
MY_JOBS_LIMIT = 50
MAX_STRATEGIES = 6
# Au moins un mois de séances ; au plus 30 ans d'historique relus
MIN_TRADING_DAYS = 20
MIN_CALENDAR_DAYS = 28
MAX_HISTORY_BARS = 8_000
NAME_MAX_LENGTH = 120
CUSTOM_NAME_MAX_LENGTH = 60
# Avancement : 5 % pour la lecture, 90 % pour les stratégies, le reste pour l'enregistrement
READING_PROGRESS = 2
STRATEGIES_START = 5
STRATEGIES_SHARE = 90
SAVING_PROGRESS = 97
PROGRESS_STEP = 2


@dataclass(frozen=True, slots=True)
class StrategyChoice:
    """Une stratégie de la bibliothèque (`template_id`, `parameters`), ou construite sans code
    (`name`, `rules`)."""

    template_id: str | None
    parameters: dict[str, float] = field(default_factory=dict)
    name: str | None = None
    rules: StrategyRules | None = None


@dataclass(frozen=True, slots=True)
class ChosenRules:
    name: str
    template_id: str | None
    rules: StrategyRules


@dataclass(frozen=True, slots=True)
class BacktestRequest:
    symbol: str
    first_day: date
    last_day: date
    initial_capital: Decimal
    strategies: tuple[StrategyChoice, ...]
    name: str | None = None
    # Protections communes (B3, ADR-021 D11) : pour chaque stratégie qui n'a pas les siennes,
    # sauf la référence achat-conservation, qui reste une référence pure
    stop_loss: Decimal | None = None
    take_profit: Decimal | None = None


@dataclass(frozen=True, slots=True)
class ComputedBacktest:
    """Le résultat calculé d'un backtest, avant d'être enregistré pour son propriétaire (ou
    montré en vitrine sur la page d'accueil, ADR-022)."""

    currency: str
    first_day: date
    last_day: date
    sources: tuple[str, ...]
    is_synthetic: bool
    execution_parameters_version: int
    strategies: tuple[StoredStrategy, ...]


class BacktestService:
    def __init__(
        self,
        jobs: JobRepository,
        backtests: BacktestRepository,
        candles: CandleRepository,
        executions: ExecutionService,
        trials: StrategyStudyRepository,
        clock: Callable[[], datetime],
    ) -> None:
        self.jobs = jobs
        self.backtests = backtests
        self.candles = candles
        self.executions = executions
        self.trials = trials
        self.clock = clock

    def templates(self) -> tuple[StrategyTemplate, ...]:
        return TEMPLATES

    def start(self, owner_id: UUID, request: BacktestRequest) -> Job:
        """Vérifie tout ce qui peut l'être sans calcul, puis met le backtest en file."""
        if not 1 <= len(request.strategies) <= MAX_STRATEGIES:
            raise RuleViolationError(
                "STRATEGY_COUNT", f"De 1 à {MAX_STRATEGIES} stratégies par backtest."
            )
        self.executions.context_of(request.symbol)
        self.check_period(request)
        chosen = [_rules_of(choice) for choice in request.strategies]
        duplicate = first_duplicate([item.rules for item in chosen])
        if duplicate is not None:
            first, second = duplicate
            raise RuleViolationError(
                "DUPLICATE_STRATEGY",
                f"Les stratégies {first} et {second} ont les mêmes règles : changez les paramètres "
                "de l'une, ou retirez-la.",
            )
        for item in chosen:
            _protected(item, request)
        return self.jobs.enqueue(owner_id, BACKTEST_KIND, _request_to_json(request), self.clock())

    def run(self, job: Job, progress: ProgressReporter) -> UUID:
        """Le calcul du worker : historique, puis chaque stratégie, puis l'enregistrement."""
        request = _request_from_json(job.parameters)
        computed = self.compute(request, progress.report)
        progress.report(SAVING_PROGRESS, "Enregistrement du résultat")
        backtest = StoredBacktest(
            id=uuid4(),
            owner_id=job.owner_id,
            job_id=job.id,
            name=request.name or _default_name(request),
            symbol=request.symbol,
            currency=computed.currency,
            first_day=computed.first_day,
            last_day=computed.last_day,
            initial_capital=request.initial_capital,
            sources=computed.sources,
            is_synthetic=computed.is_synthetic,
            execution_model_version=MODEL_VERSION,
            execution_parameters_version=computed.execution_parameters_version,
            strategies=computed.strategies,
            created_at=self.clock(),
        )
        self.backtests.save(backtest)
        self._count_trials(backtest)
        return backtest.id

    def _count_trials(self, backtest: StoredBacktest) -> None:
        """EXT-14 : un backtest est un essai de réglage comme un autre."""
        for strategy in backtest.strategies:
            template = find_template(strategy.template_id or "")
            if template is None or not template.parameters:
                continue
            self.trials.record_trials(
                backtest.owner_id,
                backtest.symbol,
                (backtest.first_day, backtest.last_day),
                template.id,
                [template.resolved(strategy.parameters)],
                self.clock(),
            )

    def compute(
        self, request: BacktestRequest, report: Callable[[int, str], None]
    ) -> ComputedBacktest:
        """Le calcul seul : historique, puis chaque stratégie avec le modèle d'exécution unique."""
        report(READING_PROGRESS, "Lecture de l'historique")
        bars, sources = self.history_of(request)
        first_index = next(
            (index for index, bar in enumerate(bars) if bar.day >= request.first_day), len(bars)
        )
        trading_days = len(bars) - first_index
        if trading_days < MIN_TRADING_DAYS:
            raise JobFailedError(
                f"Seulement {trading_days} séance(s) d'historique sur cette période ; "
                f"il en faut au moins {MIN_TRADING_DAYS}."
            )
        context = self.executions.context_of(request.symbol)
        costs = costs_of(context)
        strategies: list[StoredStrategy] = []
        count = len(request.strategies)
        for index, choice in enumerate(request.strategies):
            chosen = _protected(_rules_of(choice), request)
            label = f"Stratégie {index + 1} sur {count} : {chosen.name}"
            run = run_strategy(
                bars,
                first_index,
                chosen.rules,
                request.initial_capital,
                costs,
                _progress_of(report, index, count, label),
            )
            strategies.append(
                StoredStrategy(
                    key=f"s{index + 1}",
                    name=chosen.name,
                    template_id=chosen.template_id,
                    parameters=dict(choice.parameters),
                    rules=chosen.rules,
                    metrics=compute_metrics(request.initial_capital, run),
                    equity=run.equity,
                    trades=run.trades,
                    performance=measure_performance(
                        request.initial_capital, run.equity, run.trades
                    ),
                )
            )
        used_sources = sources[first_index:]
        return ComputedBacktest(
            currency=context.instrument.currency,
            first_day=bars[first_index].day,
            last_day=bars[-1].day,
            sources=tuple(sorted(set(used_sources))),
            is_synthetic=SYNTHETIC_SOURCE in used_sources,
            execution_parameters_version=context.parameters_version,
            strategies=tuple(strategies),
        )

    def history_range(self, symbol: str) -> HistoryRange:
        """Les jours qu'un backtest de cet instrument peut couvrir."""
        self.executions.context_of(symbol)
        bounds = self.candles.history_range_of(symbol)
        if bounds is None:
            raise RuleViolationError(
                "NO_HISTORY", f"{symbol} n'a pas encore d'historique journalier."
            )
        return bounds

    def job_of(self, owner_id: UUID, job_id: UUID) -> Job:
        job = self.jobs.find(job_id)
        if job is None or job.owner_id != owner_id:
            raise NotFoundError("JOB_NOT_FOUND", "Aucun calcul de ce nom parmi les vôtres.")
        return job

    def jobs_of(self, owner_id: UUID) -> list[Job]:
        """Mes derniers calculs, du plus récent au plus ancien (Mes analyses, EXT-30)."""
        return self.jobs.list_of_owner(owner_id, MY_JOBS_LIMIT)

    def cancel(self, owner_id: UUID, job_id: UUID) -> Job:
        self.job_of(owner_id, job_id)
        return self.jobs.request_cancel(job_id, self.clock())

    def backtest(self, owner_id: UUID, backtest_id: UUID) -> StoredBacktest:
        backtest = self.backtests.find(backtest_id)
        if backtest is None or backtest.owner_id != owner_id:
            raise NotFoundError("BACKTEST_NOT_FOUND", "Aucun backtest de ce nom parmi les vôtres.")
        return backtest

    def summaries(self, owner_id: UUID) -> list[BacktestSummary]:
        return self.backtests.list_for_owner(owner_id)

    def check_period(self, request: BacktestRequest) -> None:
        if (request.last_day - request.first_day).days < MIN_CALENDAR_DAYS:
            raise RuleViolationError(
                "PERIOD_TOO_SHORT", "La période doit couvrir au moins un mois."
            )
        bounds = self.history_range(request.symbol)
        if request.first_day < bounds.first_day or request.last_day > bounds.last_day:
            raise RuleViolationError(
                "PERIOD_OUTSIDE_HISTORY",
                f"L'historique de {request.symbol} va du {bounds.first_day:%d/%m/%Y} au "
                f"{bounds.last_day:%d/%m/%Y}.",
            )

    def history_of(self, request: BacktestRequest) -> tuple[list[DailyBar], list[str]]:
        """Séances jusqu'au dernier jour demandé, avec celles d'avant qui amorcent les
        indicateurs ; une seule bougie par jour, et la source de chacune."""
        stored = self.candles.load(
            request.symbol,
            Timeframe.D1,
            [CandleSeries.HISTORICAL],
            MAX_HISTORY_BARS,
            before=datetime.combine(request.last_day + timedelta(days=1), time(), UTC),
        )
        by_day = {item.candle.open_time.date(): item for item in stored}
        days = sorted(by_day)
        bars = [DailyBar(day, by_day[day].candle.open, by_day[day].candle.close) for day in days]
        return bars, [by_day[day].source for day in days]


def custom_rules_problem(rules: StrategyRules) -> str | None:
    """Ce qu'une stratégie construite doit avoir de plus qu'une règle valable : une entrée (sans
    condition d'entrée, ce serait l'achat-conservation de la bibliothèque)."""
    if not rules.entry:
        return "Ajoutez au moins une condition d'entrée."
    return None


def _rules_of(choice: StrategyChoice) -> ChosenRules:
    if choice.rules is not None:
        name = choice.name or "Stratégie construite"
        problem = custom_rules_problem(choice.rules)
        if problem is not None:
            raise RuleViolationError("INVALID_STRATEGY", f"{name} : {problem}")
        return ChosenRules(name, None, choice.rules)
    template = find_template(choice.template_id or "")
    if template is None:
        raise RuleViolationError(
            "UNKNOWN_STRATEGY", f"La stratégie {choice.template_id} n'est pas dans la bibliothèque."
        )
    try:
        return ChosenRules(template.name, template.id, template.build(choice.parameters))
    except ValueError as problem:
        raise RuleViolationError("INVALID_STRATEGY", f"{template.name} : {problem}.") from problem


def _protected(chosen: ChosenRules, request: BacktestRequest) -> ChosenRules:
    """Les protections communes du backtest, sauf pour la référence achat-conservation."""
    if chosen.template_id == BUY_AND_HOLD:
        return chosen
    try:
        rules = with_common_protections(chosen.rules, request.stop_loss, request.take_profit)
    except ValueError as problem:
        raise RuleViolationError("INVALID_PROTECTION", f"{problem}.") from problem
    return ChosenRules(chosen.name, chosen.template_id, rules)


def costs_of(context: ExecutionContext) -> InstrumentCosts:
    return InstrumentCosts(
        parameters=context.parameters,
        tick_size=context.instrument.tick_size,
        lot_size=context.instrument.lot_size,
        annual_volatility=context.annual_volatility,
        average_daily_volume=context.average_daily_volume,
    )


def _progress_of(
    report: Callable[[int, str], None], index: int, count: int, label: str
) -> Callable[[int, int], None]:
    """Rapporte l'avancement par pas de 2 % : quelques écritures par stratégie, pas une par jour."""
    last_reported = -PROGRESS_STEP

    def on_day(done: int, total: int) -> None:
        nonlocal last_reported
        share = (index + done / total) / count
        percent = STRATEGIES_START + int(STRATEGIES_SHARE * share)
        if percent - last_reported >= PROGRESS_STEP:
            last_reported = percent
            report(percent, label)

    return on_day


def _default_name(request: BacktestRequest) -> str:
    name = f"{request.symbol} du {request.first_day:%d/%m/%Y} au {request.last_day:%d/%m/%Y}"
    return name[:NAME_MAX_LENGTH]


def _request_to_json(request: BacktestRequest) -> dict[str, Any]:
    return {
        "name": request.name,
        "symbol": request.symbol,
        "firstDay": request.first_day.isoformat(),
        "lastDay": request.last_day.isoformat(),
        "initialCapital": str(request.initial_capital),
        "strategies": [_choice_to_json(choice) for choice in request.strategies],
        "stopLoss": None if request.stop_loss is None else str(request.stop_loss),
        "takeProfit": None if request.take_profit is None else str(request.take_profit),
    }


def _choice_to_json(choice: StrategyChoice) -> dict[str, Any]:
    return {
        "templateId": choice.template_id,
        "parameters": choice.parameters,
        "name": choice.name,
        "rules": None if choice.rules is None else rules_to_json(choice.rules),
    }


def _request_from_json(data: dict[str, Any]) -> BacktestRequest:
    return BacktestRequest(
        name=data["name"],
        symbol=data["symbol"],
        first_day=date.fromisoformat(data["firstDay"]),
        last_day=date.fromisoformat(data["lastDay"]),
        initial_capital=Decimal(data["initialCapital"]),
        strategies=tuple(
            StrategyChoice(
                template_id=item["templateId"],
                parameters=dict(item["parameters"]),
                name=item.get("name"),
                rules=None if item.get("rules") is None else rules_from_json(item["rules"]),
            )
            for item in data["strategies"]
        ),
        stop_loss=None if data.get("stopLoss") is None else Decimal(data["stopLoss"]),
        take_profit=None if data.get("takeProfit") is None else Decimal(data["takeProfit"]),
    )
