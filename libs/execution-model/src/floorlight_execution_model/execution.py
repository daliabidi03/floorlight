"""Exécution d'un ordre face au marché (TRD-02) : déclenchement, limite, quantité, prix, frais."""

from dataclasses import dataclass
from decimal import Decimal
from enum import StrEnum

from floorlight_execution_model.costs import (
    AMOUNT_QUANTUM,
    bid_and_ask,
    commission,
    fillable_quantity,
    market_impact,
    round_to_tick_against_trader,
)
from floorlight_execution_model.market import MarketSnapshot
from floorlight_execution_model.orders import OrderSide, OrderToExecute, OrderType
from floorlight_execution_model.parameters import MODEL_VERSION, ExecutionParameters


class OutcomeStatus(StrEnum):
    FILLED = "FILLED"
    PARTIALLY_FILLED = "PARTIALLY_FILLED"
    WAITING = "WAITING"


class WaitReason(StrEnum):
    MARKET_CLOSED = "MARKET_CLOSED"
    STOP_NOT_TRIGGERED = "STOP_NOT_TRIGGERED"
    LIMIT_NOT_REACHED = "LIMIT_NOT_REACHED"


@dataclass(frozen=True, slots=True)
class Fill:
    """Une exécution, dans la devise de cotation de l'instrument.

    - `spread_cost` : ce que coûte la demi-fourchette par rapport au dernier prix ;
    - `impact_cost` : ce que coûte en plus l'impact de la taille de l'ordre (arrondi compris).
    """

    quantity: Decimal
    price: Decimal
    notional: Decimal
    commission: Decimal
    spread_cost: Decimal
    impact_cost: Decimal


@dataclass(frozen=True, slots=True)
class ExecutionOutcome:
    status: OutcomeStatus
    fill: Fill | None
    wait_reason: WaitReason | None
    is_stop_triggered: bool
    model_version: str = MODEL_VERSION


def is_stop_reached(side: OrderSide, stop_price: Decimal, price: Decimal) -> bool:
    """Un stop d'achat se déclenche quand le prix monte jusqu'au seuil, un stop de vente quand
    il descend jusqu'au seuil."""
    return price >= stop_price if side is OrderSide.BUY else price <= stop_price


def simulate_execution(
    order: OrderToExecute, market: MarketSnapshot, parameters: ExecutionParameters
) -> ExecutionOutcome:
    """Exécute ce qui peut l'être maintenant ; sinon dit pourquoi l'ordre attend."""
    if not market.is_session_open:
        return _waiting(WaitReason.MARKET_CLOSED, order.is_stop_triggered)
    is_triggered = order.is_stop_triggered
    if order.order_type in (OrderType.STOP, OrderType.STOP_LIMIT) and not is_triggered:
        assert order.stop_price is not None  # garanti par OrderToExecute  # noqa: S101
        is_triggered = is_stop_reached(order.side, order.stop_price, market.price)
        if not is_triggered:
            return _waiting(WaitReason.STOP_NOT_TRIGGERED, is_triggered=False)

    bid, ask = bid_and_ask(market.price, parameters.spread_bps)
    quoted = ask if order.side is OrderSide.BUY else bid
    has_limit = order.order_type in (OrderType.LIMIT, OrderType.STOP_LIMIT)
    limit = order.limit_price if has_limit else None
    if limit is not None and not _is_limit_reachable(order.side, quoted, limit):
        return _waiting(WaitReason.LIMIT_NOT_REACHED, is_triggered)

    quantity = fillable_quantity(
        order.quantity, market.average_daily_volume, parameters.max_participation, market.lot_size
    )
    impact = market_impact(
        quantity,
        market.average_daily_volume,
        market.annual_volatility,
        parameters.impact_coefficient,
    )
    moved = quoted * (1 + impact) if order.side is OrderSide.BUY else quoted * (1 - impact)
    price = round_to_tick_against_trader(moved, market.tick_size, order.side)
    if limit is not None:
        # Un ordre à cours limité ne s'exécute jamais au-delà de sa limite
        price = min(price, limit) if order.side is OrderSide.BUY else max(price, limit)
    notional = price * quantity
    fill = Fill(
        quantity=quantity,
        price=price,
        notional=notional.quantize(AMOUNT_QUANTUM),
        commission=commission(notional, parameters.commission_bps),
        spread_cost=(quantity * abs(quoted - market.price)).quantize(AMOUNT_QUANTUM),
        impact_cost=(quantity * abs(price - quoted)).quantize(AMOUNT_QUANTUM),
    )
    status = OutcomeStatus.FILLED if quantity == order.quantity else OutcomeStatus.PARTIALLY_FILLED
    return ExecutionOutcome(
        status=status, fill=fill, wait_reason=None, is_stop_triggered=is_triggered
    )


def _is_limit_reachable(side: OrderSide, quoted: Decimal, limit: Decimal) -> bool:
    return quoted <= limit if side is OrderSide.BUY else quoted >= limit


def _waiting(reason: WaitReason, is_triggered: bool) -> ExecutionOutcome:
    return ExecutionOutcome(
        status=OutcomeStatus.WAITING, fill=None, wait_reason=reason, is_stop_triggered=is_triggered
    )
