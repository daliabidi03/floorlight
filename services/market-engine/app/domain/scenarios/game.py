"""Une partie de scénario, séance par séance (FOR-05 ; ADR-025 D4).

Fiche : docs/formules.md, F-SCN-02.

À la clôture de la séance t, l'élève voit cours, valeur et nouvelles, et passe des ordres au
marché ; ils s'exécutent à l'ouverture de t + 1 (la clôture de t) par le modèle d'exécution
unique, aux coûts de la phase : fourchette et impact multipliés, volume divisé par le facteur de
liquidité. Les ventes passent d'abord (elles libèrent des liquidités), puis les achats, ramenés à
ce que les liquidités permettent. Ni vente à découvert ni crédit. Une part non exécutée (volume du
jour) est annulée, et dite dans les exécutions.
"""

from collections.abc import Mapping, Sequence
from dataclasses import dataclass, field, replace
from decimal import ROUND_FLOOR, Decimal

from app.domain.backtest.engine import (
    AMOUNT_QUANTUM,
    InstrumentCosts,
    market_at,
    market_fill,
    whole_lots,
)
from app.domain.scenarios.definition import STARTING_PRICE, AssetMove, Scenario
from floorlight_execution_model import ExecutionParameters, Fill, MarketSnapshot, OrderSide

CENT = Decimal("0.01")
UNIT = Decimal(1)
MAX_ORDER_QUANTITY = Decimal(10_000_000)
MAX_PENDING_ORDERS = 20
MAX_ADVANCE = 5
# Un achat trop cher (impact) baisse lot par lot, au plus autant de fois
MAX_SIZING_ATTEMPTS = 5


@dataclass(frozen=True, slots=True)
class ScenarioOrder:
    asset: str
    side: OrderSide
    quantity: Decimal


@dataclass(frozen=True, slots=True)
class ScenarioTrade:
    """Une exécution, à l'ouverture de la séance `session` ; `requested` : la quantité demandée."""

    session: int
    asset: str
    side: OrderSide
    requested: Decimal
    quantity: Decimal
    price: Decimal
    notional: Decimal
    commission: Decimal
    spread_cost: Decimal
    impact_cost: Decimal


@dataclass(frozen=True, slots=True)
class RunState:
    """Où en est la partie : dernière séance révélée, liquidités, quantités, ordres en attente,
    exécutions, et valeur à la clôture de chaque séance révélée (séance 0 : le départ)."""

    step: int
    cash: Decimal
    quantities: Mapping[str, Decimal]
    pending: tuple[ScenarioOrder, ...] = ()
    trades: tuple[ScenarioTrade, ...] = ()
    values: tuple[Decimal, ...] = field(default_factory=tuple)


def starting_quantities(scenario: Scenario) -> dict[str, Decimal]:
    """La répartition de départ, achetée à 100 avant la première séance, sans frais : des unités
    entières, le reste en liquidités."""
    return {
        asset.code: (
            scenario.capital
            * Decimal(str(scenario.allocation.get(asset.code, 0.0)))
            / STARTING_PRICE
        ).to_integral_value(rounding=ROUND_FLOOR)
        for asset in scenario.assets
    }


def value_of(
    cash: Decimal, quantities: Mapping[str, Decimal], prices: Mapping[str, Decimal]
) -> Decimal:
    total = cash + sum((quantities[code] * prices[code] for code in quantities), Decimal(0))
    return total.quantize(CENT)


def start_state(scenario: Scenario, closes: Sequence[Mapping[str, Decimal]]) -> RunState:
    quantities = starting_quantities(scenario)
    cash = scenario.capital - sum(
        (quantity * STARTING_PRICE for quantity in quantities.values()), Decimal(0)
    )
    return RunState(
        step=0, cash=cash, quantities=quantities, values=(value_of(cash, quantities, closes[0]),)
    )


def place_order(state: RunState, scenario: Scenario, order: ScenarioOrder) -> RunState:
    """Ajoute un ordre, exécuté à l'ouverture de la séance suivante."""
    if state.step >= scenario.session_count:
        raise ValueError("La partie est terminée : plus aucun ordre")
    if order.asset not in state.quantities:
        raise ValueError("Cet actif n'est pas dans le scénario")
    if order.quantity <= 0 or order.quantity != order.quantity.to_integral_value():
        raise ValueError("Une quantité entière et positive")
    if order.quantity > MAX_ORDER_QUANTITY:
        raise ValueError("Quantité trop grande")
    if len(state.pending) >= MAX_PENDING_ORDERS:
        raise ValueError(f"Au plus {MAX_PENDING_ORDERS} ordres en attente")
    if order.side is OrderSide.SELL:
        already_sold = sum(
            (
                item.quantity
                for item in state.pending
                if item.asset == order.asset and item.side is OrderSide.SELL
            ),
            Decimal(0),
        )
        if order.quantity + already_sold > state.quantities[order.asset]:
            raise ValueError("Vente à découvert impossible : on ne vend que ce que l'on détient")
    return replace(state, pending=(*state.pending, order))


def cancel_orders(state: RunState) -> RunState:
    return replace(state, pending=())


def phase_costs(parameters: ExecutionParameters, move: AssetMove, factor: float) -> InstrumentCosts:
    """Coûts d'un actif générique pendant une phase : ceux de sa classe d'actif, la fourchette et
    l'impact multipliés par le facteur de liquidité, le volume divisé par lui ; la volatilité de la
    phase pour l'impact."""
    liquidity = Decimal(str(factor))
    scaled = replace(
        parameters,
        spread_bps=parameters.spread_bps * liquidity,
        impact_coefficient=parameters.impact_coefficient * liquidity,
    )
    volatility = (
        Decimal(str(move.volatility))
        if move.volatility > 0
        else parameters.default_annual_volatility
    )
    return InstrumentCosts(
        parameters=scaled,
        tick_size=CENT,
        lot_size=UNIT,
        annual_volatility=volatility,
        average_daily_volume=parameters.default_daily_volume / liquidity,
    )


def advance(
    state: RunState,
    scenario: Scenario,
    closes: Sequence[Mapping[str, Decimal]],
    parameters_of: Mapping[str, ExecutionParameters],
    sessions: int,
) -> RunState:
    """Joue `sessions` séances (de 1 à 5, sans dépasser la fin) : les ordres en attente à
    l'ouverture de la première, puis chaque clôture."""
    if not 1 <= sessions <= MAX_ADVANCE:
        raise ValueError(f"On avance de 1 à {MAX_ADVANCE} séances à la fois")
    if state.step >= scenario.session_count:
        raise ValueError("La partie est terminée")
    current = state
    for _ in range(min(sessions, scenario.session_count - state.step)):
        current = _play_session(current, scenario, closes, parameters_of)
    return current


def _play_session(
    state: RunState,
    scenario: Scenario,
    closes: Sequence[Mapping[str, Decimal]],
    parameters_of: Mapping[str, ExecutionParameters],
) -> RunState:
    session = state.step + 1
    phase = scenario.phases[scenario.phase_of(session)]
    opening = closes[session - 1]
    cash = state.cash
    quantities = dict(state.quantities)
    trades = list(state.trades)
    ordered = sorted(state.pending, key=lambda order: order.side is OrderSide.BUY)
    for order in ordered:
        asset = next(item for item in scenario.assets if item.code == order.asset)
        costs = phase_costs(
            parameters_of[asset.code], phase.moves[asset.code], phase.liquidity_factor
        )
        market = market_at(opening[asset.code], costs)
        if order.side is OrderSide.SELL:
            quantity = min(order.quantity, quantities[asset.code])
            if quantity <= 0:
                continue
            fill = market_fill(OrderSide.SELL, quantity, market, costs.parameters)
            cash = (cash + fill.notional - fill.commission).quantize(AMOUNT_QUANTUM)
            quantities[asset.code] -= fill.quantity
        else:
            bought = _affordable_buy(order.quantity, cash, market, costs)
            if bought is None:
                continue
            fill = bought
            cash = (cash - fill.notional - fill.commission).quantize(AMOUNT_QUANTUM)
            quantities[asset.code] += fill.quantity
        trades.append(
            ScenarioTrade(
                session=session,
                asset=asset.code,
                side=order.side,
                requested=order.quantity,
                quantity=fill.quantity,
                price=fill.price,
                notional=fill.notional,
                commission=fill.commission,
                spread_cost=fill.spread_cost,
                impact_cost=fill.impact_cost,
            )
        )
    return RunState(
        step=session,
        cash=cash,
        quantities=quantities,
        pending=(),
        trades=tuple(trades),
        values=(*state.values, value_of(cash, quantities, closes[session])),
    )


def _affordable_buy(
    requested: Decimal, cash: Decimal, market: MarketSnapshot, costs: InstrumentCosts
) -> Fill | None:
    """L'achat demandé, ou moins si les liquidités ne suffisent pas (frais et impact compris) ;
    rien si elles ne paient pas une unité."""
    quantity = requested
    for _ in range(MAX_SIZING_ATTEMPTS):
        if quantity <= 0:
            return None
        fill = market_fill(OrderSide.BUY, quantity, market, costs.parameters)
        cost = fill.notional + fill.commission
        if cost <= cash:
            return fill
        quantity = min(
            quantity - costs.lot_size, whole_lots(quantity * cash / cost, costs.lot_size)
        )
    return None
