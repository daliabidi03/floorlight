"""Exécution d'un ordre : exemples calculés à la main et propriétés (TRD-02, F-TRD-04 à 07)."""

from decimal import Decimal

from hypothesis import given
from hypothesis import strategies as st

from floorlight_execution_model import (
    DEFAULT_PARAMETERS,
    AssetClass,
    MarketSnapshot,
    OrderSide,
    OrderToExecute,
    OrderType,
    OutcomeStatus,
    WaitReason,
    simulate_execution,
)

EQUITY = DEFAULT_PARAMETERS[AssetClass.EQUITY]
FOREX = DEFAULT_PARAMETERS[AssetClass.FOREX]


def apple(price: str = "250.00", is_open: bool = True) -> MarketSnapshot:
    return MarketSnapshot(
        price=Decimal(price),
        tick_size=Decimal("0.01"),
        lot_size=Decimal(1),
        annual_volatility=Decimal("0.24"),
        average_daily_volume=Decimal(41_000_000),
        is_session_open=is_open,
    )


def market(side: OrderSide, quantity: int) -> OrderToExecute:
    return OrderToExecute(side=side, order_type=OrderType.MARKET, quantity=Decimal(quantity))


class TestMarketOrders:
    def test_a_buy_pays_the_ask_plus_the_impact_rounded_up_to_the_tick(self) -> None:
        # ask 250,0625 ; impact 0,000 023 611 → 250,068 404 → 250,07 USD
        # 400 * 250,07 = 100 028 USD ; frais 10 pb = 100,028 USD
        outcome = simulate_execution(market(OrderSide.BUY, 400), apple(), EQUITY)

        assert outcome.status is OutcomeStatus.FILLED
        assert outcome.fill is not None
        assert outcome.fill.price == Decimal("250.07")
        assert outcome.fill.notional == Decimal("100028")
        assert outcome.fill.commission == Decimal("100.028")
        # demi-fourchette : 400 * 0,0625 = 25 ; impact et arrondi : 400 * 0,0075 = 3
        assert outcome.fill.spread_cost == Decimal(25)
        assert outcome.fill.impact_cost == Decimal(3)

    def test_a_sell_receives_the_bid_minus_the_impact_rounded_down(self) -> None:
        # EUR/USD 1,1130, fourchette 2 pb : bid 1,112 888 7 ; impact 0,3 * 0,005 039 5 * √(10⁻⁵)
        # = 0,000 004 781 → 1,112 883 4 → 1,1128 ; 10 000 EUR → 11 128 USD, sans frais
        euro = MarketSnapshot(
            price=Decimal("1.1130"),
            tick_size=Decimal("0.0001"),
            lot_size=Decimal(1000),
            annual_volatility=Decimal("0.08"),
            average_daily_volume=Decimal(1_000_000_000),
            is_session_open=True,
        )

        outcome = simulate_execution(market(OrderSide.SELL, 10_000), euro, FOREX)

        assert outcome.fill is not None
        assert outcome.fill.price == Decimal("1.1128")
        assert outcome.fill.notional == Decimal(11_128)
        assert outcome.fill.commission == 0

    def test_a_large_order_on_an_illiquid_share_is_executed_in_part(self) -> None:
        # 20 000 titres par jour : 5 % = 1 000 par passage ; impact 0,5 * 0,012 599 * √0,05
        # = 0,001 408 6 ; ask 10,0025 * 1,001 408 6 = 10,016 59 → 10,02 TND
        illiquid = MarketSnapshot(
            price=Decimal("10.00"),
            tick_size=Decimal("0.01"),
            lot_size=Decimal(1),
            annual_volatility=Decimal("0.20"),
            average_daily_volume=Decimal(20_000),
            is_session_open=True,
        )

        outcome = simulate_execution(market(OrderSide.BUY, 3000), illiquid, EQUITY)

        assert outcome.status is OutcomeStatus.PARTIALLY_FILLED
        assert outcome.fill is not None
        assert outcome.fill.quantity == 1000
        assert outcome.fill.price == Decimal("10.02")
        assert outcome.fill.commission == Decimal("10.02")

    def test_a_closed_market_makes_the_order_wait(self) -> None:
        outcome = simulate_execution(market(OrderSide.BUY, 10), apple(is_open=False), EQUITY)

        assert outcome.status is OutcomeStatus.WAITING
        assert outcome.wait_reason is WaitReason.MARKET_CLOSED
        assert outcome.fill is None


class TestLimitOrders:
    def test_a_buy_limit_below_the_ask_waits(self) -> None:
        order = OrderToExecute(
            OrderSide.BUY, OrderType.LIMIT, Decimal(10), limit_price=Decimal("250.06")
        )

        outcome = simulate_execution(order, apple(), EQUITY)

        assert outcome.wait_reason is WaitReason.LIMIT_NOT_REACHED

    def test_a_limit_order_never_executes_beyond_its_limit(self) -> None:
        # 4 000 000 demandés, 2 050 000 exécutables (5 %) ; impact 0,001 690 3 →
        # 250,485 2 → 250,49, ramené à la limite 250,20
        order = OrderToExecute(
            OrderSide.BUY, OrderType.LIMIT, Decimal(4_000_000), limit_price=Decimal("250.20")
        )

        outcome = simulate_execution(order, apple(), EQUITY)

        assert outcome.status is OutcomeStatus.PARTIALLY_FILLED
        assert outcome.fill is not None
        assert outcome.fill.quantity == 2_050_000
        assert outcome.fill.price == Decimal("250.20")

    def test_a_sell_limit_above_the_bid_waits(self) -> None:
        order = OrderToExecute(
            OrderSide.SELL, OrderType.LIMIT, Decimal(10), limit_price=Decimal("250.00")
        )

        assert simulate_execution(order, apple(), EQUITY).wait_reason is (
            WaitReason.LIMIT_NOT_REACHED
        )


class TestStopOrders:
    def test_a_sell_stop_waits_until_the_price_falls_to_its_threshold(self) -> None:
        order = OrderToExecute(
            OrderSide.SELL, OrderType.STOP, Decimal(10), stop_price=Decimal("245.00")
        )

        waiting = simulate_execution(order, apple("250.00"), EQUITY)
        triggered = simulate_execution(order, apple("244.90"), EQUITY)

        assert waiting.wait_reason is WaitReason.STOP_NOT_TRIGGERED
        assert not waiting.is_stop_triggered
        assert triggered.status is OutcomeStatus.FILLED
        assert triggered.is_stop_triggered
        assert triggered.fill is not None
        # bid 244,838 8 moins l'impact, arrondi vers le bas
        assert triggered.fill.price == Decimal("244.83")

    def test_a_triggered_stop_limit_becomes_a_limit_order(self) -> None:
        # Seuil franchi plus tôt ; le prix est remonté au-dessus de la limite d'achat
        order = OrderToExecute(
            OrderSide.BUY,
            OrderType.STOP_LIMIT,
            Decimal(10),
            limit_price=Decimal("251.00"),
            stop_price=Decimal("250.50"),
            is_stop_triggered=True,
        )

        outcome = simulate_execution(order, apple("252.00"), EQUITY)

        assert outcome.wait_reason is WaitReason.LIMIT_NOT_REACHED
        assert outcome.is_stop_triggered


@given(
    price=st.decimals(min_value=Decimal("0.5"), max_value=Decimal(5000), places=2),
    quantity=st.integers(min_value=1, max_value=5_000_000),
    side=st.sampled_from(OrderSide),
)
def test_an_execution_always_costs_the_client_something(
    price: Decimal, quantity: int, side: OrderSide
) -> None:
    """Propriété : on achète toujours au moins au dernier prix, on vend toujours au plus ; la
    quantité exécutée est positive et ne dépasse jamais celle demandée."""
    outcome = simulate_execution(market(side, quantity), apple(str(price)), EQUITY)

    assert outcome.fill is not None
    assert 0 < outcome.fill.quantity <= quantity
    if side is OrderSide.BUY:
        assert outcome.fill.price >= price
    else:
        assert outcome.fill.price <= price
    assert outcome.fill.commission >= 0
