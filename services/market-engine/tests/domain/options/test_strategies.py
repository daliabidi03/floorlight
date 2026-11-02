"""Stratégies d'options (F-OPT-04) : jambes, gain ou perte, seuils de rentabilité et extrêmes, sur
l'exemple de F-EDU-20 calculé à la main.

Primes de l'exemple, par action : call 100 à 4 ; call 110 à 1,50 ; put 100 à 3,50 ; put 90 à 1 ;
put 95 à 2. Cours du jour 100.
"""

import itertools

import pytest
from hypothesis import given
from hypothesis import strategies as st

from app.domain.options.black_scholes import MarketInputs
from app.domain.options.strategies import (
    CURVE_POINTS,
    SHAPES,
    Leg,
    LegKind,
    Side,
    StrategyKind,
    breakevens,
    build_legs,
    curve_prices,
    extremes,
    pnl_at_expiry,
    pnl_today,
    position_greeks,
    price_legs,
    setup_cost,
)

MARKET = MarketInputs(spot=100.0, years=0.25, rate=0.03, volatility=0.25)


class TestLegs:
    def test_covered_call_is_the_share_and_a_sold_call(self) -> None:
        assert build_legs(StrategyKind.COVERED_CALL, [110.0]) == (
            Leg(LegKind.SHARES, Side.LONG),
            Leg(LegKind.CALL, Side.SHORT, 110.0),
        )

    def test_bear_put_spread_buys_the_higher_put(self) -> None:
        assert build_legs(StrategyKind.BEAR_PUT_SPREAD, [90.0, 100.0]) == (
            Leg(LegKind.PUT, Side.LONG, 100.0),
            Leg(LegKind.PUT, Side.SHORT, 90.0),
        )

    def test_strikes_are_checked(self) -> None:
        with pytest.raises(ValueError, match="2 prix d'exercice attendus"):
            build_legs(StrategyKind.BULL_CALL_SPREAD, [100.0])
        with pytest.raises(ValueError, match="sous le second"):
            build_legs(StrategyKind.BULL_CALL_SPREAD, [110.0, 100.0])
        with pytest.raises(ValueError, match="strictement positif"):
            build_legs(StrategyKind.LONG_CALL, [0.0])

    def test_every_strategy_has_default_strikes_from_low_to_high(self) -> None:
        for shape in SHAPES:
            assert list(shape.default_moneyness) == sorted(shape.default_moneyness)
            assert len(build_legs(shape.kind, shape.default_moneyness)) >= 1


class TestHandCalculatedExample:
    def test_covered_call(self) -> None:
        # Coût : 100 (action) - 1,50 (call vendu) = 98,50
        legs = build_legs(StrategyKind.COVERED_CALL, [110.0])
        cost = 98.5
        assert pnl_at_expiry(legs, cost, 120.0) == pytest.approx(11.5)
        assert pnl_at_expiry(legs, cost, 90.0) == pytest.approx(-8.5)
        assert breakevens(legs, cost) == pytest.approx((98.5,))
        result = extremes(legs, cost)
        assert result.max_gain == pytest.approx(11.5)
        assert result.max_loss == pytest.approx(98.5)

    def test_straddle(self) -> None:
        # Coût : 4 + 3,50 = 7,50 ; nul à 100 ± 7,50
        legs = build_legs(StrategyKind.STRADDLE, [100.0])
        assert pnl_at_expiry(legs, 7.5, 100.0) == pytest.approx(-7.5)
        assert breakevens(legs, 7.5) == pytest.approx((92.5, 107.5))
        result = extremes(legs, 7.5)
        assert result.max_gain is None
        assert result.max_loss == pytest.approx(7.5)

    def test_bull_call_spread(self) -> None:
        # Coût : 4 - 1,50 = 2,50 ; gain plafonné à 10 - 2,50 = 7,50
        legs = build_legs(StrategyKind.BULL_CALL_SPREAD, [100.0, 110.0])
        assert pnl_at_expiry(legs, 2.5, 120.0) == pytest.approx(7.5)
        assert pnl_at_expiry(legs, 2.5, 90.0) == pytest.approx(-2.5)
        assert breakevens(legs, 2.5) == pytest.approx((102.5,))
        assert extremes(legs, 2.5).max_gain == pytest.approx(7.5)

    def test_bear_put_spread(self) -> None:
        # Coût : 3,50 - 1 = 2,50 ; gain plafonné à 10 - 2,50 = 7,50, nul à 97,50
        legs = build_legs(StrategyKind.BEAR_PUT_SPREAD, [90.0, 100.0])
        assert breakevens(legs, 2.5) == pytest.approx((97.5,))
        result = extremes(legs, 2.5)
        assert result.max_gain == pytest.approx(7.5)
        assert result.max_loss == pytest.approx(2.5)

    def test_protective_put(self) -> None:
        # Coût : 100 + 2 = 102 ; à 80 : 80 + 15 - 102 = -7, la perte la pire
        legs = build_legs(StrategyKind.PROTECTIVE_PUT, [95.0])
        assert pnl_at_expiry(legs, 102.0, 80.0) == pytest.approx(-7.0)
        assert breakevens(legs, 102.0) == pytest.approx((102.0,))
        result = extremes(legs, 102.0)
        assert result.max_gain is None
        assert result.max_loss == pytest.approx(7.0)

    def test_long_put_gains_most_when_the_share_is_worthless(self) -> None:
        legs = build_legs(StrategyKind.LONG_PUT, [100.0])
        assert extremes(legs, 3.5).max_gain == pytest.approx(96.5)


class TestPricedPosition:
    def test_cost_is_premiums_paid_minus_premiums_received(self) -> None:
        priced = price_legs(build_legs(StrategyKind.BULL_CALL_SPREAD, [100.0, 110.0]), MARKET)
        bought, sold = priced
        assert setup_cost(priced) == pytest.approx(bought.price - sold.price)
        assert 0 < setup_cost(priced) < 10

    def test_covered_call_delta_is_below_one(self) -> None:
        priced = price_legs(build_legs(StrategyKind.COVERED_CALL, [105.0]), MARKET)
        call_delta = priced[1].greeks.delta
        assert position_greeks(priced).delta == pytest.approx(1 - call_delta)

    def test_straddle_at_the_money_has_almost_no_delta(self) -> None:
        priced = price_legs(build_legs(StrategyKind.STRADDLE, [100.0]), MARKET)
        assert abs(position_greeks(priced).delta) < 0.2
        assert position_greeks(priced).theta < 0

    def test_curve_covers_the_strikes_with_a_regular_step(self) -> None:
        legs = build_legs(StrategyKind.BULL_CALL_SPREAD, [100.0, 140.0])
        prices = curve_prices(100.0, legs, MARKET)
        assert len(prices) == CURVE_POINTS
        assert prices[0] <= 75.0
        assert prices[-1] >= 154.0
        steps = {round(later - earlier, 9) for earlier, later in itertools.pairwise(prices)}
        assert len(steps) == 1


@given(st.sampled_from([shape.kind for shape in SHAPES]))
def test_today_pnl_is_zero_at_the_current_price(kind: StrategyKind) -> None:
    """Au cours du jour, la position vaut exactement ce qu'elle a coûté."""
    shape = next(shape for shape in SHAPES if shape.kind is kind)
    legs = build_legs(kind, [MARKET.spot * moneyness for moneyness in shape.default_moneyness])
    cost = setup_cost(price_legs(legs, MARKET))
    assert pnl_today(legs, cost, MARKET) == pytest.approx(0.0, abs=1e-9)


@given(st.sampled_from([shape.kind for shape in SHAPES]))
def test_breakevens_are_zeros_of_the_expiry_pnl(kind: StrategyKind) -> None:
    shape = next(shape for shape in SHAPES if shape.kind is kind)
    legs = build_legs(kind, [MARKET.spot * moneyness for moneyness in shape.default_moneyness])
    cost = setup_cost(price_legs(legs, MARKET))
    found = breakevens(legs, cost)
    assert found
    for price in found:
        assert pnl_at_expiry(legs, cost, price) == pytest.approx(0.0, abs=1e-9)
