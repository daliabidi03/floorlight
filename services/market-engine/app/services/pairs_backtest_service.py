"""Backtests de trading de paires (FOR-04 ; ADR-024 D4) : la demande est vérifiée par l'API puis
mise en file ; le worker `market-jobs` la calcule et enregistre le résultat, que son propriétaire
relit, comme un backtest d'un instrument (ADR-021 D6, D7).

Période : les dernières années de séances communes aux deux instruments, précédées des séances de
formation qui estiment le modèle de la paire. Historique journalier réel s'il a été importé, sinon
synthétique, et dit comme tel. Chaque jambe passe par le modèle d'exécution unique, avec les
paramètres du moment de sa classe d'actif.
"""

from collections.abc import Callable
from dataclasses import dataclass
from datetime import date, datetime, timedelta
from decimal import Decimal
from typing import Any
from uuid import UUID, uuid4

from app.domain.backtest.engine import InstrumentCosts
from app.domain.backtest.metrics import measure_curve
from app.domain.candles import CandleSeries, Timeframe
from app.domain.pairs.engine import PairBar, PairCosts, PairRun, run_pairs, run_reference
from app.domain.pairs.model import PairRules, estimate_pair
from app.services.candle_repository import SYNTHETIC_SOURCE, CandleRepository
from app.services.errors import NotFoundError, RuleViolationError
from app.services.execution_service import ExecutionContext, ExecutionService
from app.services.pairs_backtest_repository import (
    PAIRS_KEY,
    REFERENCE_KEY,
    PairsBacktestRepository,
    PairsBacktestSummary,
    StoredPairsBacktest,
    StoredPairStrategy,
)
from floorlight_execution_model import MODEL_VERSION
from floorlight_jobs import Job, JobFailedError, JobRepository, ProgressReporter

PAIRS_KIND = "pairs_backtest"
MIN_YEARS = 1
MAX_YEARS = 5
DAYS_PER_YEAR = 365
MIN_TRADING_SESSIONS = 20
MAX_HISTORY_BARS = 8_000
NAME_MAX_LENGTH = 120
PAIRS_NAME = "Trading de paires"
REFERENCE_NAME = "Achat-conservation des deux"
# Avancement : lecture, paires, référence, enregistrement
READING_PROGRESS = 5
PAIRS_START = 10
PAIRS_SHARE = 80
REFERENCE_PROGRESS = 92
SAVING_PROGRESS = 97
PROGRESS_STEP = 2


@dataclass(frozen=True, slots=True)
class PairsBacktestRequest:
    symbol_a: str
    symbol_b: str
    years: int
    rules: PairRules
    initial_capital: Decimal
    name: str | None = None


def _costs(context: ExecutionContext) -> InstrumentCosts:
    return InstrumentCosts(
        parameters=context.parameters,
        tick_size=context.instrument.tick_size,
        lot_size=context.instrument.lot_size,
        annual_volatility=context.annual_volatility,
        average_daily_volume=context.average_daily_volume,
    )


class PairsBacktestService:
    def __init__(
        self,
        jobs: JobRepository,
        backtests: PairsBacktestRepository,
        candles: CandleRepository,
        executions: ExecutionService,
        clock: Callable[[], datetime],
    ) -> None:
        self.jobs = jobs
        self.backtests = backtests
        self.candles = candles
        self.executions = executions
        self.clock = clock

    def start(self, owner_id: UUID, request: PairsBacktestRequest) -> Job:
        """Vérifie tout ce qui peut l'être sans calcul, puis met le backtest en file."""
        self._contexts(request)
        if not MIN_YEARS <= request.years <= MAX_YEARS:
            raise RuleViolationError(
                "INVALID_PERIOD", f"Période de trading : de {MIN_YEARS} à {MAX_YEARS} ans."
            )
        return self.jobs.enqueue(owner_id, PAIRS_KIND, _request_to_json(request), self.clock())

    def run(self, job: Job, progress: ProgressReporter) -> UUID:
        request = _request_from_json(job.parameters)
        context_a, context_b = self._contexts(request)
        progress.report(READING_PROGRESS, "Lecture des deux historiques")
        bars, sources = self._common_history(request)
        start, formation_first = self._period(request, bars)
        formation = bars[formation_first : start + 1]
        model = estimate_pair(
            [float(bar.close_a) for bar in formation], [float(bar.close_b) for bar in formation]
        )
        if model is None:
            raise JobFailedError(
                "Pendant la formation, les deux cours n'ont pas monté ensemble (bêta nul ou "
                "négatif) : ce n'est pas une paire à trader. Choisissez deux instruments proches."
            )
        traded = bars[start:]
        costs = PairCosts(a=_costs(context_a), b=_costs(context_b))
        pairs = run_pairs(
            traded,
            0,
            model,
            request.rules,
            request.initial_capital,
            costs,
            _progress_of(progress),
        )
        progress.report(REFERENCE_PROGRESS, "Référence : achat-conservation des deux")
        reference = run_reference(traded, 0, request.initial_capital, costs)
        progress.report(SAVING_PROGRESS, "Enregistrement du résultat")
        used_sources = sources[formation_first:]
        backtest = StoredPairsBacktest(
            id=uuid4(),
            owner_id=job.owner_id,
            job_id=job.id,
            name=request.name or _default_name(request, traded[0].day, traded[-1].day),
            symbol_a=request.symbol_a,
            name_a=context_a.instrument.name,
            symbol_b=request.symbol_b,
            name_b=context_b.instrument.name,
            currency=context_a.instrument.currency,
            formation_first_day=bars[formation_first].day,
            first_day=traded[0].day,
            last_day=traded[-1].day,
            initial_capital=request.initial_capital,
            rules=request.rules,
            model=model,
            strategies=(
                _stored(PAIRS_KEY, PAIRS_NAME, request.initial_capital, pairs),
                _stored(REFERENCE_KEY, REFERENCE_NAME, request.initial_capital, reference),
            ),
            sources=tuple(sorted({code for codes in used_sources for code in codes})),
            is_synthetic=any(SYNTHETIC_SOURCE in codes for codes in used_sources),
            execution_model_version=MODEL_VERSION,
            execution_parameters_versions={
                request.symbol_a: context_a.parameters_version,
                request.symbol_b: context_b.parameters_version,
            },
            created_at=self.clock(),
        )
        self.backtests.save(backtest)
        return backtest.id

    def backtest(self, owner_id: UUID, backtest_id: UUID) -> StoredPairsBacktest:
        backtest = self.backtests.find(backtest_id)
        if backtest is None or backtest.owner_id != owner_id:
            raise NotFoundError(
                "PAIRS_BACKTEST_NOT_FOUND", "Aucun backtest de paires de ce nom parmi les vôtres."
            )
        return backtest

    def summaries(self, owner_id: UUID) -> list[PairsBacktestSummary]:
        return self.backtests.list_for_owner(owner_id)

    def _contexts(self, request: PairsBacktestRequest) -> tuple[ExecutionContext, ExecutionContext]:
        if request.symbol_a == request.symbol_b:
            raise RuleViolationError(
                "SAME_INSTRUMENT", "Une paire se fait avec deux instruments différents."
            )
        context_a = self.executions.context_of(request.symbol_a)
        context_b = self.executions.context_of(request.symbol_b)
        currency_a = context_a.instrument.currency
        currency_b = context_b.instrument.currency
        if currency_a != currency_b:
            raise RuleViolationError(
                "CURRENCY_MISMATCH",
                f"Les deux instruments doivent être cotés dans la même devise ({currency_a} et "
                f"{currency_b} ici) : l'écart entre leurs cours n'aurait sinon pas de sens.",
            )
        return context_a, context_b

    def _common_history(
        self, request: PairsBacktestRequest
    ) -> tuple[list[PairBar], list[set[str]]]:
        """Les séances communes aux deux instruments, et les sources de chacune."""
        loaded = [
            {
                item.candle.open_time.date(): item
                for item in self.candles.load(
                    symbol, Timeframe.D1, [CandleSeries.HISTORICAL], MAX_HISTORY_BARS
                )
            }
            for symbol in (request.symbol_a, request.symbol_b)
        ]
        days = sorted(loaded[0].keys() & loaded[1].keys())
        bars = [
            PairBar(
                day,
                loaded[0][day].candle.open,
                loaded[0][day].candle.close,
                loaded[1][day].candle.open,
                loaded[1][day].candle.close,
            )
            for day in days
        ]
        return bars, [{loaded[0][day].source, loaded[1][day].source} for day in days]

    def _period(self, request: PairsBacktestRequest, bars: list[PairBar]) -> tuple[int, int]:
        """L'indice de la dernière séance de formation (première décision) et celui de la
        première séance de formation ; refuse un historique commun trop court."""
        if not bars:
            raise JobFailedError("Les deux instruments n'ont aucune séance en commun.")
        trading_start = bars[-1].day - timedelta(days=DAYS_PER_YEAR * request.years)
        first_traded = next(
            (index for index, bar in enumerate(bars) if bar.day > trading_start), len(bars)
        )
        start = first_traded - 1
        formation_first = start - request.rules.formation_days + 1
        trading_sessions = len(bars) - start
        if formation_first < 0 or trading_sessions < MIN_TRADING_SESSIONS:
            raise JobFailedError(
                f"Historique commun trop court : {len(bars)} séance(s), pour "
                f"{request.rules.formation_days} séances de formation et {request.years} an(s) de "
                "trading. Raccourcissez la période ou la formation."
            )
        return start, formation_first


def _stored(key: str, name: str, capital: Decimal, run: PairRun) -> StoredPairStrategy:
    return StoredPairStrategy(
        key=key,
        name=name,
        metrics=measure_curve(capital, [point.value for point in run.equity], run.trades),
        equity=run.equity,
        trades=run.trades,
    )


def _progress_of(progress: ProgressReporter) -> Callable[[int, int], None]:
    """Rapporte l'avancement par pas de 2 % : quelques écritures, pas une par jour."""
    last_reported = -PROGRESS_STEP

    def on_day(done: int, total: int) -> None:
        nonlocal last_reported
        percent = PAIRS_START + int(PAIRS_SHARE * done / total)
        if percent - last_reported >= PROGRESS_STEP:
            last_reported = percent
            progress.report(percent, "Trading de paires, séance par séance")

    return on_day


def _default_name(request: PairsBacktestRequest, first: date, last: date) -> str:
    name = f"{request.symbol_a} / {request.symbol_b} du {first:%d/%m/%Y} au {last:%d/%m/%Y}"
    return name[:NAME_MAX_LENGTH]


def _request_to_json(request: PairsBacktestRequest) -> dict[str, Any]:
    return {
        "name": request.name,
        "symbolA": request.symbol_a,
        "symbolB": request.symbol_b,
        "years": request.years,
        "formationDays": request.rules.formation_days,
        "entryZ": request.rules.entry_z,
        "exitZ": request.rules.exit_z,
        "stopZ": request.rules.stop_z,
        "initialCapital": str(request.initial_capital),
    }


def _request_from_json(data: dict[str, Any]) -> PairsBacktestRequest:
    return PairsBacktestRequest(
        name=data["name"],
        symbol_a=data["symbolA"],
        symbol_b=data["symbolB"],
        years=data["years"],
        rules=PairRules(data["formationDays"], data["entryZ"], data["exitZ"], data["stopZ"]),
        initial_capital=Decimal(data["initialCapital"]),
    )
