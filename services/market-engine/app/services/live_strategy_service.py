"""Le service des stratégies en direct (EXT-16, ADR-040 D6) : core-api garde l'état et passe les
ordres ; ici, on décide avec les mêmes règles que le backtest, et on mesure l'écart.
"""

from collections.abc import Callable
from dataclasses import dataclass
from datetime import UTC, date, datetime, time
from decimal import Decimal
from uuid import UUID

from app.domain.backtest.engine import DailyBar, affordable_quantity, run_strategy
from app.domain.backtest.live import live_decision
from app.domain.backtest.metrics import compute_metrics
from app.domain.backtest.rules import StrategyRules
from app.domain.candles import CandleSeries, Timeframe
from app.services.backtest_repository import StoredStrategy
from app.services.backtest_service import MAX_HISTORY_BARS, BacktestService, costs_of
from app.services.errors import NotFoundError, RuleViolationError


@dataclass(frozen=True, slots=True)
class HeldPosition:
    quantity: Decimal
    entry_price: Decimal | None
    has_entered: bool
    cash: Decimal


@dataclass(frozen=True, slots=True)
class DecisionAnswer:
    close_day: date
    close_price: Decimal
    action: str
    reason: str
    quantity: Decimal
    is_session_open: bool


@dataclass(frozen=True, slots=True)
class ReplayAnswer:
    last_day: date
    last_close: Decimal
    final_value: Decimal
    total_return: float
    trade_count: int


@dataclass(frozen=True, slots=True)
class BacktestedStrategy:
    name: str
    symbol: str
    currency: str
    template_id: str | None
    rules: StrategyRules


class LiveStrategyService:
    def __init__(
        self,
        backtests: BacktestService,
        is_schedule_enforced: Callable[[], bool],
        market_time: Callable[[], datetime],
        clock: Callable[[], datetime],
    ) -> None:
        self.backtests = backtests
        self.is_schedule_enforced = is_schedule_enforced
        self.market_time = market_time
        self.clock = clock

    def strategy_of(self, owner_id: UUID, backtest_id: UUID, key: str) -> BacktestedStrategy:
        """La stratégie à brancher : celle d'un backtest de son propriétaire."""
        backtest = self.backtests.backtest(owner_id, backtest_id)
        strategy = next((item for item in backtest.strategies if item.key == key), None)
        if strategy is None:
            raise NotFoundError("STRATEGY_NOT_FOUND", "Cette stratégie n'est pas dans ce backtest.")
        return _backtested(strategy, backtest.symbol, backtest.currency)

    def decide(self, symbol: str, rules: StrategyRules, held: HeldPosition) -> DecisionAnswer:
        """Jusqu'à la dernière séance close, jamais celle du jour : aucun biais d'anticipation."""
        closes = self._closes_before_today(symbol)
        if not closes:
            raise RuleViolationError("NO_HISTORY", f"{symbol} n'a pas d'historique journalier.")
        day, price = closes[-1]
        decision = live_decision(
            rules, [close for _, close in closes], held.quantity, held.entry_price, held.has_entered
        )
        context = self.backtests.executions.context_of(symbol)
        quantity = (
            affordable_quantity(held.cash, price, costs_of(context))
            if decision.action == "BUY"
            else held.quantity
            if decision.action == "SELL"
            else Decimal(0)
        )
        return DecisionAnswer(
            close_day=day,
            close_price=price,
            action=decision.action,
            reason=decision.reason,
            quantity=quantity,
            is_session_open=self.backtests.executions.is_session_open(
                symbol, self.market_time(), self.is_schedule_enforced()
            ),
        )

    def replay(
        self, symbol: str, rules: StrategyRules, first_day: date, capital: Decimal
    ) -> ReplayAnswer | None:
        """Le backtest de la même période ; rien tant qu'aucune séance n'est close depuis."""
        stored = self.backtests.candles.load(
            symbol, Timeframe.D1, [CandleSeries.HISTORICAL], MAX_HISTORY_BARS, before=self._today()
        )
        by_day = {item.candle.open_time.date(): item.candle for item in stored}
        days = sorted(by_day)
        bars = [DailyBar(day, by_day[day].open, by_day[day].close) for day in days]
        first_index = next((index for index, day in enumerate(days) if day >= first_day), None)
        if first_index is None:
            return None
        context = self.backtests.executions.context_of(symbol)
        run = run_strategy(bars, first_index, rules, capital, costs_of(context))
        metrics = compute_metrics(capital, run)
        return ReplayAnswer(
            last_day=days[-1],
            last_close=bars[-1].close,
            final_value=metrics.final_value,
            total_return=metrics.total_return,
            trade_count=metrics.trade_count,
        )

    def _closes_before_today(self, symbol: str) -> list[tuple[date, Decimal]]:
        stored = self.backtests.candles.load(
            symbol, Timeframe.D1, [CandleSeries.HISTORICAL], MAX_HISTORY_BARS, before=self._today()
        )
        by_day = {item.candle.open_time.date(): item.candle.close for item in stored}
        return sorted(by_day.items())

    def _today(self) -> datetime:
        return datetime.combine(self.clock().date(), time(), UTC)


def _backtested(strategy: StoredStrategy, symbol: str, currency: str) -> BacktestedStrategy:
    return BacktestedStrategy(strategy.name, symbol, currency, strategy.template_id, strategy.rules)
