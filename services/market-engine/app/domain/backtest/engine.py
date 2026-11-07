"""La simulation d'une stratégie, jour par jour, sans biais d'anticipation (ANA-03, ADR-021).

Chaque séance :
1. l'ordre décidé la veille s'exécute à l'**ouverture**, par le modèle d'exécution unique
   (`simulate_execution` : fourchette, impact, frais, quantité exécutable), comme un ordre au
   marché du trading manuel ;
2. à la **clôture**, la stratégie décide avec les seuls cours connus jusque-là (curseur de
   `PastSeries`) : entrer, sortir, ou rien ; sa décision s'exécutera le lendemain ;
3. le portefeuille est valorisé à la clôture : liquidités + quantité fois le cours.

Achat de tout ce que les liquidités permettent, en lots entiers, en position longue seulement. Le
stop-loss et le take-profit se jugent à la clôture, sur le prix moyen d'entrée. La dernière séance
ne décide plus rien : une position encore ouverte reste valorisée au dernier cours.
"""

from collections.abc import Callable, Sequence
from dataclasses import dataclass, field
from datetime import date
from decimal import ROUND_FLOOR, Decimal
from enum import StrEnum

from app.domain.backtest.past import Cursor
from app.domain.backtest.rules import SignalBook, StrategyRules
from floorlight_execution_model import (
    ExecutionParameters,
    Fill,
    MarketSnapshot,
    OrderSide,
    OrderToExecute,
    OrderType,
    simulate_execution,
)

AMOUNT_QUANTUM = Decimal("0.00000001")
BASIS_POINTS_PER_UNIT = Decimal(10_000)
HALF = Decimal("0.5")
# Ajustements de la quantité quand l'impact de marché rend l'achat plus cher que prévu
MAX_SIZING_ATTEMPTS = 5


@dataclass(frozen=True, slots=True)
class DailyBar:
    day: date
    open: Decimal
    close: Decimal


@dataclass(frozen=True, slots=True)
class InstrumentCosts:
    """Ce que le modèle d'exécution sait de l'instrument : les mêmes valeurs que pour un ordre du
    trading manuel (paramètres de sa classe d'actif, volatilité et volume quotidien moyen)."""

    parameters: ExecutionParameters
    tick_size: Decimal
    lot_size: Decimal
    annual_volatility: Decimal
    average_daily_volume: Decimal


class TradeReason(StrEnum):
    ENTRY = "ENTRY"
    EXIT = "EXIT"
    STOP_LOSS = "STOP_LOSS"
    TAKE_PROFIT = "TAKE_PROFIT"


@dataclass(frozen=True, slots=True)
class Trade:
    """Une exécution ; montants dans la devise de cotation de l'instrument."""

    day: date
    side: OrderSide
    reason: TradeReason
    quantity: Decimal
    price: Decimal
    notional: Decimal
    commission: Decimal
    spread_cost: Decimal
    impact_cost: Decimal


@dataclass(frozen=True, slots=True)
class EquityPoint:
    day: date
    value: Decimal
    cash: Decimal
    quantity: Decimal


@dataclass(frozen=True, slots=True)
class StrategyRun:
    equity: tuple[EquityPoint, ...]
    trades: tuple[Trade, ...]


@dataclass(slots=True)
class _Account:
    cash: Decimal
    quantity: Decimal = Decimal(0)
    entry_price: Decimal | None = None
    has_entered: bool = False
    trades: list[Trade] = field(default_factory=list)

    def value(self, price: Decimal) -> Decimal:
        return (self.cash + self.quantity * price).quantize(AMOUNT_QUANTUM)


@dataclass(frozen=True, slots=True)
class _Order:
    side: OrderSide
    reason: TradeReason


def run_strategy(
    bars: Sequence[DailyBar],
    first_day: int,
    rules: StrategyRules,
    capital: Decimal,
    costs: InstrumentCosts,
    on_day: Callable[[int, int], None] | None = None,
) -> StrategyRun:
    """Simule la stratégie de `bars[first_day]` à la dernière séance ; les séances d'avant ne
    servent qu'à amorcer les indicateurs. `on_day(fait, total)` suit l'avancement."""
    if not 0 <= first_day < len(bars):
        raise ValueError("la première séance doit être dans l'historique")
    cursor = Cursor()
    book = SignalBook(rules, [float(bar.close) for bar in bars], cursor)
    account = _Account(cash=capital)
    equity: list[EquityPoint] = []
    pending: _Order | None = None
    last = len(bars) - 1
    total = len(bars) - first_day
    for index in range(first_day, len(bars)):
        bar = bars[index]
        if pending is not None:
            pending = _execute(pending, bar, account, costs)
        cursor.today = index
        if index < last and pending is None:
            pending = _decide(rules, book, account, bar.close)
        equity.append(
            EquityPoint(bar.day, account.value(bar.close), account.cash, account.quantity)
        )
        if on_day is not None:
            on_day(index - first_day + 1, total)
    return StrategyRun(tuple(equity), tuple(account.trades))


def decide_at_close(
    rules: StrategyRules,
    closes: Sequence[Decimal],
    quantity: Decimal,
    entry_price: Decimal | None,
    has_entered: bool,
) -> tuple[OrderSide, TradeReason] | None:
    """La décision du backtest (EXT-16), à la dernière clôture connue : le même code, pour que la
    marche réelle ne puisse pas décider autrement. Rien d'autre que ces clôtures n'est lu."""
    cursor = Cursor()
    cursor.today = len(closes) - 1
    book = SignalBook(rules, [float(close) for close in closes], cursor)
    account = _Account(
        cash=Decimal(0), quantity=quantity, entry_price=entry_price, has_entered=has_entered
    )
    order = _decide(rules, book, account, closes[-1])
    return None if order is None else (order.side, order.reason)


def affordable_quantity(cash: Decimal, price: Decimal, costs: InstrumentCosts) -> Decimal:
    """La taille d'un achat, celle du backtest : lots entiers payables, frais compris."""
    return _affordable_quantity(cash, price, costs)


def _decide(
    rules: StrategyRules, book: SignalBook, account: _Account, close: Decimal
) -> _Order | None:
    if account.quantity > 0:
        protection = _protection(rules, account.entry_price, close)
        if protection is not None:
            return _Order(OrderSide.SELL, protection)
        if rules.exit and book.matches(rules.exit, rules.exit_match):
            return _Order(OrderSide.SELL, TradeReason.EXIT)
        return None
    if not rules.entry:
        # Achat-conservation : une seule entrée, le premier jour
        return None if account.has_entered else _Order(OrderSide.BUY, TradeReason.ENTRY)
    if book.matches(rules.entry, rules.entry_match):
        return _Order(OrderSide.BUY, TradeReason.ENTRY)
    return None


def _protection(
    rules: StrategyRules, entry_price: Decimal | None, close: Decimal
) -> TradeReason | None:
    if entry_price is None:
        return None
    if rules.stop_loss is not None and close <= entry_price * (1 - rules.stop_loss):
        return TradeReason.STOP_LOSS
    if rules.take_profit is not None and close >= entry_price * (1 + rules.take_profit):
        return TradeReason.TAKE_PROFIT
    return None


def _execute(
    order: _Order, bar: DailyBar, account: _Account, costs: InstrumentCosts
) -> _Order | None:
    """Exécute l'ordre à l'ouverture ; rend ce qui reste à vendre (vente partielle), sinon rien."""
    market = market_at(bar.open, costs)
    if order.side is OrderSide.BUY:
        _buy(order, bar.day, market, account, costs)
        return None
    fill = market_fill(OrderSide.SELL, account.quantity, market, costs.parameters)
    account.cash = (account.cash + fill.notional - fill.commission).quantize(AMOUNT_QUANTUM)
    account.quantity -= fill.quantity
    account.trades.append(_trade(bar.day, OrderSide.SELL, order.reason, fill))
    if account.quantity > 0:
        return order
    account.entry_price = None
    return None


def _buy(
    order: _Order, day: date, market: MarketSnapshot, account: _Account, costs: InstrumentCosts
) -> None:
    """Achète tout ce que les liquidités permettent. Si l'impact rend l'achat trop cher, la
    quantité baisse, lot par lot ; un achat partiel (volume quotidien) n'est pas complété."""
    quantity = _affordable_quantity(account.cash, market.price, costs)
    for _ in range(MAX_SIZING_ATTEMPTS):
        if quantity <= 0:
            return
        fill = market_fill(OrderSide.BUY, quantity, market, costs.parameters)
        cost = fill.notional + fill.commission
        if cost <= account.cash:
            previous = account.quantity * (account.entry_price or Decimal(0))
            account.cash = (account.cash - cost).quantize(AMOUNT_QUANTUM)
            account.quantity += fill.quantity
            account.entry_price = (previous + fill.notional) / account.quantity
            account.has_entered = True
            account.trades.append(_trade(day, OrderSide.BUY, order.reason, fill))
            return
        smaller = whole_lots(quantity * account.cash / cost, costs.lot_size)
        quantity = smaller if smaller < quantity else quantity - costs.lot_size


def _affordable_quantity(cash: Decimal, price: Decimal, costs: InstrumentCosts) -> Decimal:
    """Lots entiers payables au prix acheteur, frais compris (avant l'impact de marché)."""
    parameters = costs.parameters
    ask = price * (1 + parameters.spread_bps / BASIS_POINTS_PER_UNIT * HALF)
    unit_cost = ask * (1 + parameters.commission_bps / BASIS_POINTS_PER_UNIT)
    return whole_lots(cash / unit_cost, costs.lot_size)


def market_at(price: Decimal, costs: InstrumentCosts) -> MarketSnapshot:
    """Le marché d'un instrument à l'ouverture d'une séance, pour le modèle d'exécution."""
    return MarketSnapshot(
        price=price,
        tick_size=costs.tick_size,
        lot_size=costs.lot_size,
        annual_volatility=costs.annual_volatility,
        average_daily_volume=costs.average_daily_volume,
        is_session_open=True,
    )


def whole_lots(quantity: Decimal, lot_size: Decimal) -> Decimal:
    return (quantity / lot_size).to_integral_value(rounding=ROUND_FLOOR) * lot_size


def market_fill(
    side: OrderSide, quantity: Decimal, market: MarketSnapshot, parameters: ExecutionParameters
) -> Fill:
    """Un ordre au marché par le modèle d'exécution unique (séance ouverte : toujours exécuté)."""
    outcome = simulate_execution(
        OrderToExecute(side, OrderType.MARKET, quantity), market, parameters
    )
    if outcome.fill is None:
        # Impossible ici : la séance est ouverte et l'ordre est au marché
        raise RuntimeError(f"ordre au marché non exécuté : {outcome.wait_reason}")
    return outcome.fill


def _trade(day: date, side: OrderSide, reason: TradeReason, fill: Fill) -> Trade:
    return Trade(
        day=day,
        side=side,
        reason=reason,
        quantity=fill.quantity,
        price=fill.price,
        notional=fill.notional,
        commission=fill.commission,
        spread_cost=fill.spread_cost,
        impact_cost=fill.impact_cost,
    )
