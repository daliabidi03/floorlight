"""Parties de scénarios de marché (FOR-05 ; ADR-025).

Une partie appartient à son seul joueur (404 pour tout autre). Au départ, le scénario est copié
dans la partie, sa graine tirée au hasard et tous ses cours générés ; l'API n'en révèle que les
séances déjà jouées. Chaque coup (ordre, annulation, séance suivante) se joue sous verrou de la
partie, dans une transaction.
"""

import secrets
from collections.abc import Callable, Mapping
from dataclasses import dataclass, replace
from datetime import UTC, date, datetime, time, timedelta
from decimal import Decimal
from uuid import UUID, uuid4

from app.domain.candles import Candle, CandleSeries, Timeframe
from app.domain.instrument import AssetClass
from app.domain.scenarios.debrief import Debrief, debrief_of, reference_values
from app.domain.scenarios.definition import HistoricalReplay, Scenario
from app.domain.scenarios.game import (
    RunState,
    ScenarioOrder,
    advance,
    cancel_orders,
    place_order,
    start_state,
)
from app.domain.scenarios.paths import generate_closes, rebased_closes
from app.domain.scenarios.session_candles import (
    RealBar,
    SessionCandle,
    rebased_candles,
    simulated_candles,
)
from app.services.candle_repository import SYNTHETIC_SOURCE, CandleRepository
from app.services.errors import NotFoundError, RuleViolationError
from app.services.execution_parameters_service import ExecutionParametersService
from app.services.scenario_repository import (
    RunStatus,
    RunSummary,
    ScenarioRepository,
    StoredRun,
    StoredScenario,
)
from floorlight_execution_model import AssetClass as ExecutionAssetClass
from floorlight_execution_model import ExecutionParameters

# Graine d'une partie : un entier de 31 bits, tiré au hasard, gardé pour rejouer à l'identique
SEED_BITS = 31
# Dix-neuf ans d'historique au plus, relus de la fin vers le début
MAX_HISTORY_BARS = 6_000
# Une place fermée le premier jour : sa dernière clôture connue compte
WEEK_DAYS = 7


@dataclass(frozen=True, slots=True)
class RunView:
    """Ce que le joueur voit : la partie jusqu'à la séance jouée, et le débriefing à la fin."""

    run: StoredRun
    # Valeur de l'investisseur passif aux mêmes séances
    reference_values: tuple[Decimal, ...]
    debrief: Debrief | None


@dataclass(frozen=True, slots=True)
class RunCandles:
    """Les bougies des séances jouées (EXT-82) : vraies pour une crise réelle, sinon calculées."""

    is_real: bool
    # Le jour réel de chaque séance d'une crise rejouée ; aucun pour un scénario généré
    days: tuple[date | None, ...]
    candles: list[dict[str, SessionCandle]]


class ScenarioService:
    def __init__(
        self,
        scenarios: ScenarioRepository,
        execution_parameters: ExecutionParametersService,
        candles: CandleRepository,
        clock: Callable[[], datetime],
    ) -> None:
        self.scenarios = scenarios
        self.execution_parameters = execution_parameters
        self.candles = candles
        self.clock = clock

    def playable(self) -> list[StoredScenario]:
        return self.scenarios.list_scenarios(include_archived=False)

    def start(
        self,
        owner_id: UUID,
        code: str,
        adjust: Callable[[Scenario], Scenario] | None = None,
    ) -> RunView:
        """Une partie commence. `adjust` donne le scénario tel qu'un niveau de la Salle des jeux le
        fait jouer (capital, durée : EXT-49) ; la partie garde cette version."""
        stored = self.scenarios.find_scenario(code)
        if stored is None or stored.is_archived:
            raise NotFoundError("SCENARIO_NOT_FOUND", "Aucun scénario jouable de ce nom.")
        scenario = stored.scenario if adjust is None else adjust(stored.scenario)
        seed = secrets.randbits(SEED_BITS)
        closes = (
            generate_closes(scenario, seed)
            if scenario.history is None
            else self._real_closes(scenario.history, scenario.session_count)
        )
        now = self.clock()
        run = StoredRun(
            id=uuid4(),
            owner_id=owner_id,
            scenario=scenario,
            seed=seed,
            closes=closes,
            state=start_state(scenario, closes),
            status=RunStatus.IN_PROGRESS,
            is_objective_met=None,
            final_return=None,
            started_at=now,
            updated_at=now,
            finished_at=None,
        )
        self.scenarios.insert_run(run)
        return self._view(run)

    def _real_closes(
        self, history: HistoricalReplay, session_count: int
    ) -> tuple[dict[str, Decimal], ...]:
        """Les cours de la crise, sur le calendrier du premier actif. Rien de synthétique : une
        crise « réelle » rejouée sur un historique inventé serait un mensonge (règle d'or 19)."""
        by_asset: dict[str, dict[date, Decimal]] = {}
        for code, symbol in history.symbols.items():
            by_asset[code] = self._closes_of(symbol, history)
        first_asset = next(iter(by_asset.values()))
        calendar = sorted(day for day in first_asset if day >= history.first_day)
        if len(calendar) != session_count + 1:
            raise _history_missing()
        closes_by_asset = {
            code: [_close_at(closes, day) for day in calendar] for code, closes in by_asset.items()
        }
        return rebased_closes(closes_by_asset)

    def _closes_of(self, symbol: str, history: HistoricalReplay) -> dict[date, Decimal]:
        return {day: candle.close for day, candle in self._bars_of(symbol, history).items()}

    def _bars_of(self, symbol: str, history: HistoricalReplay) -> dict[date, Candle]:
        stored = self.candles.load(
            symbol,
            Timeframe.D1,
            [CandleSeries.HISTORICAL],
            MAX_HISTORY_BARS,
            # Rien d'autre que la crise : les bougies se relisent à chaque séance jouée
            since=datetime.combine(history.first_day - timedelta(days=WEEK_DAYS), time(), UTC),
            before=datetime.combine(history.last_day + timedelta(days=1), time(), UTC),
        )
        kept = {
            item.candle.open_time.date(): item
            for item in stored
            if item.candle.open_time.date() >= history.first_day - timedelta(days=WEEK_DAYS)
        }
        if not kept or any(item.source == SYNTHETIC_SOURCE for item in kept.values()):
            raise _history_missing()
        return {day: item.candle for day, item in kept.items()}

    def run_candles(self, owner_id: UUID, run_id: UUID) -> RunCandles:
        """F-SCN-05 : les bougies des séances déjà jouées, jamais celles de l'avenir."""
        run = self._owned(self.scenarios.find_run(run_id), owner_id)
        played = run.state.step
        history = run.scenario.history
        if history is None:
            return RunCandles(
                is_real=False,
                days=(None,) * played,
                candles=simulated_candles(run.scenario, run.closes, run.seed, played),
            )
        calendar, bars = self._real_bars(history, run.scenario.session_count)
        return RunCandles(
            is_real=True,
            days=tuple(calendar[1 : played + 1]),
            candles=rebased_candles(bars)[:played],
        )

    def _real_bars(
        self, history: HistoricalReplay, session_count: int
    ) -> tuple[list[date], dict[str, list[RealBar]]]:
        """Les vraies bougies, sur le calendrier des clôtures de la partie ; un jour où la place
        d'un actif était fermée, sa dernière clôture connue, sans plus haut ni plus bas inventés."""
        by_asset = {
            code: self._bars_of(symbol, history) for code, symbol in history.symbols.items()
        }
        first_asset = next(iter(by_asset.values()))
        calendar = sorted(day for day in first_asset if day >= history.first_day)
        if len(calendar) != session_count + 1:
            raise _history_missing()
        bars: dict[str, list[RealBar]] = {}
        for code, candles in by_asset.items():
            closes = {day: candle.close for day, candle in candles.items()}
            bars[code] = [_bar_at(candles, closes, day) for day in calendar]
        return calendar, bars

    def run(self, owner_id: UUID, run_id: UUID) -> RunView:
        return self._view(self._owned(self.scenarios.find_run(run_id), owner_id))

    def runs(self, owner_id: UUID) -> list[RunSummary]:
        return self.scenarios.list_runs(owner_id)

    def place_order(self, owner_id: UUID, run_id: UUID, order: ScenarioOrder) -> RunView:
        return self._play(owner_id, run_id, lambda run: place_order(run.state, run.scenario, order))

    def cancel_orders(self, owner_id: UUID, run_id: UUID) -> RunView:
        return self._play(owner_id, run_id, lambda run: cancel_orders(run.state))

    def advance(self, owner_id: UUID, run_id: UUID, sessions: int) -> RunView:
        return self._play(
            owner_id,
            run_id,
            lambda run: advance(
                run.state, run.scenario, run.closes, self._parameters_of(run), sessions
            ),
        )

    def _play(self, owner_id: UUID, run_id: UUID, move: Callable[[StoredRun], RunState]) -> RunView:
        with self.scenarios.engine.begin() as connection:
            run = self._owned(self.scenarios.lock_run(connection, run_id), owner_id)
            try:
                state = move(run)
            except ValueError as problem:
                raise RuleViolationError("INVALID_MOVE", f"{problem}.") from problem
            played = replace(run, state=state, updated_at=self.clock())
            if state.step >= run.scenario.session_count and run.status is RunStatus.IN_PROGRESS:
                debrief = debrief_of(run.scenario, run.closes, state)
                played = replace(
                    played,
                    status=RunStatus.FINISHED,
                    is_objective_met=debrief.is_objective_met,
                    final_return=debrief.total_return,
                    finished_at=played.updated_at,
                )
            self.scenarios.save_state(connection, played)
        return self._view(played)

    def execution_parameters_of(self, run: StoredRun) -> dict[str, ExecutionParameters]:
        """Les paramètres d'exécution de chaque actif de la partie (outils du joueur, EXT-39)."""
        return self._parameters_of(run)

    def _parameters_of(self, run: StoredRun) -> dict[str, ExecutionParameters]:
        """Les paramètres d'exécution du moment de la classe d'actif de chaque actif."""
        classes = {asset.code: asset.asset_class for asset in run.scenario.assets}
        return {
            code: self.execution_parameters.of(_execution_class(asset_class)).parameters
            for code, asset_class in classes.items()
        }

    @staticmethod
    def _owned(run: StoredRun | None, owner_id: UUID) -> StoredRun:
        if run is None or run.owner_id != owner_id:
            raise NotFoundError("RUN_NOT_FOUND", "Aucune partie de ce nom parmi les vôtres.")
        return run

    @staticmethod
    def _view(run: StoredRun) -> RunView:
        references = reference_values(run.scenario, run.closes)[: run.state.step + 1]
        debrief = (
            debrief_of(run.scenario, run.closes, run.state)
            if run.status is RunStatus.FINISHED
            else None
        )
        return RunView(run=run, reference_values=references, debrief=debrief)


def _close_at(closes: Mapping[date, Decimal], day: date) -> Decimal:
    """La clôture de ce jour, ou la dernière connue : les places ne ferment pas ensemble."""
    known = [known_day for known_day in closes if known_day <= day]
    if not known:
        raise _history_missing()
    return closes[max(known)]


def _bar_at(candles: Mapping[date, Candle], closes: Mapping[date, Decimal], day: date) -> RealBar:
    candle = candles.get(day)
    if candle is None:
        close = _close_at(closes, day)
        return RealBar(open=close, high=close, low=close, close=close)
    return RealBar(open=candle.open, high=candle.high, low=candle.low, close=candle.close)


def _history_missing() -> RuleViolationError:
    return RuleViolationError(
        "HISTORY_UNAVAILABLE",
        "L'historique réel de cette crise n'est pas chargé sur cette plateforme.",
    )


def _execution_class(asset_class: AssetClass) -> ExecutionAssetClass:
    return ExecutionAssetClass(asset_class.value)
