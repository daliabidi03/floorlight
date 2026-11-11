"""Carnet d'ordres implicite du modèle d'exécution (EXT-75, docs/formules.md F-TRD-14).

Les vrais carnets sont payants. Celui-ci se déduit du modèle qui exécute les ordres : un achat
de `q` se fait à ask * (1 + i(q)), avec i(q) = k sigma_jour √(q / V) (F-TRD-05). En inversant
cette loi, la quantité qu'on peut acheter jusqu'à un prix p est
q(p) = V * ((p / ask - 1) / (k sigma_jour))².
Chaque niveau du carnet montre donc ce que le modèle exécuterait jusqu'à son prix : le carnet et
l'exécution ne peuvent pas se contredire.
"""

from dataclasses import dataclass
from decimal import ROUND_FLOOR, ROUND_HALF_EVEN, Decimal

from floorlight_execution_model.costs import (
    bid_and_ask,
    daily_volatility,
    round_to_tick_against_trader,
)
from floorlight_execution_model.orders import OrderSide
from floorlight_execution_model.parameters import (
    BASIS_POINTS_PER_UNIT,
    MAX_MARKET_IMPACT,
    ExecutionParameters,
)

DEFAULT_LEVELS = 10
TWO = Decimal(2)


@dataclass(frozen=True, slots=True)
class BookLevel:
    """Un prix du carnet, la quantité qui s'y ajoute, et le total depuis la fourchette."""

    price: Decimal
    quantity: Decimal
    cumulative: Decimal


@dataclass(frozen=True, slots=True)
class ImpliedBook:
    bid: Decimal
    ask: Decimal
    # Du meilleur prix au moins bon : acheteurs du plus haut au plus bas, vendeurs à l'inverse
    bids: tuple[BookLevel, ...]
    asks: tuple[BookLevel, ...]


def quantity_up_to(
    impact: Decimal,
    average_daily_volume: Decimal,
    annual_volatility: Decimal,
    coefficient: Decimal,
) -> Decimal:
    """La quantité dont l'impact (F-TRD-05) atteint `impact` : V * (impact / (k sigma_jour))²."""
    scale = coefficient * daily_volatility(annual_volatility)
    if scale <= 0 or impact <= 0:
        return Decimal(0)
    return average_daily_volume * (impact / scale) ** 2


def _tick_step(price: Decimal, spread_bps: Decimal, tick_size: Decimal) -> Decimal:
    """L'écart entre deux niveaux : une demi-fourchette arrondie au pas de cotation, au moins un
    pas. Les niveaux tombent ainsi sur une grille régulière, comme dans un vrai carnet."""
    half_spread = price * spread_bps / BASIS_POINTS_PER_UNIT / TWO
    ticks = (half_spread / tick_size).to_integral_value(rounding=ROUND_HALF_EVEN)
    return max(ticks, Decimal(1)) * tick_size


def _in_lots(quantity: Decimal, lot_size: Decimal) -> Decimal:
    return (quantity / lot_size).to_integral_value(rounding=ROUND_FLOOR) * lot_size


def _side(
    side: OrderSide,
    reference: Decimal,
    step: Decimal,
    parameters: ExecutionParameters,
    annual_volatility: Decimal,
    average_daily_volume: Decimal,
    tick_size: Decimal,
    lot_size: Decimal,
    levels: int,
) -> tuple[BookLevel, ...]:
    """Un côté du carnet : du premier prix au pas de cotation à partir de la fourchette (`reference`
    est l'ask ou le bid du modèle), en s'en éloignant d'un `step` à chaque niveau."""
    direction = 1 if side is OrderSide.BUY else -1
    first = round_to_tick_against_trader(reference, tick_size, side)
    rows: list[BookLevel] = []
    previous = Decimal(0)
    for rank in range(levels):
        price = first + direction * rank * step
        impact = abs(price / reference - 1)
        if price <= 0 or impact > MAX_MARKET_IMPACT:
            break
        cumulative = _in_lots(
            quantity_up_to(
                impact, average_daily_volume, annual_volatility, parameters.impact_coefficient
            ),
            lot_size,
        )
        if cumulative > previous:
            rows.append(BookLevel(price, cumulative - previous, cumulative))
            previous = cumulative
    return tuple(rows)


def implied_book(
    price: Decimal,
    parameters: ExecutionParameters,
    annual_volatility: Decimal,
    average_daily_volume: Decimal,
    tick_size: Decimal,
    lot_size: Decimal,
    levels: int = DEFAULT_LEVELS,
) -> ImpliedBook:
    """Le carnet autour du dernier prix : la fourchette du modèle, puis `levels` prix de chaque
    côté, chacun avec la quantité que le modèle exécuterait jusqu'à lui (en lots entiers)."""
    if price <= 0 or tick_size <= 0 or lot_size <= 0 or levels < 1:
        raise ValueError("prix, pas de cotation, lot et nombre de niveaux strictement positifs")
    bid, ask = bid_and_ask(price, parameters.spread_bps)
    step = _tick_step(price, parameters.spread_bps, tick_size)
    common = (parameters, annual_volatility, average_daily_volume, tick_size, lot_size, levels)
    return ImpliedBook(
        bid=bid,
        ask=ask,
        bids=_side(OrderSide.SELL, bid, step, *common),
        asks=_side(OrderSide.BUY, ask, step, *common),
    )
