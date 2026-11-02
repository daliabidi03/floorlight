"""Prix et sensibilités de Black-Scholes (F-OPT-01, F-OPT-02), sur les exemples de Hull, *Options,
Futures and Other Derivatives* (exemple 15.6 et chapitre 19), recalculés à la main."""

import math

import pytest
from hypothesis import given
from hypothesis import strategies as st

from app.domain.options.black_scholes import (
    MarketInputs,
    OptionKind,
    d1_d2,
    normal_cdf,
    option_greeks,
    option_price,
    payoff_at_expiry,
)

# Hull, exemple 15.6 : S = 42, K = 40, r = 10 %, volatilité 20 %, T = 6 mois
HULL_PRICING = MarketInputs(spot=42.0, years=0.5, rate=0.10, volatility=0.20)
# Hull, chapitre 19 : S = 49, K = 50, r = 5 %, volatilité 20 %, T = 20 semaines
HULL_GREEKS = MarketInputs(spot=49.0, years=20 / 52, rate=0.05, volatility=0.20)


def test_d1_and_d2_of_the_textbook_example() -> None:
    # d1 = (ln(42/40) + (0,10 + 0,02) · 0,5) / (0,2 · √0,5) = (0,04879 + 0,06) / 0,14142
    d1, d2 = d1_d2(40.0, HULL_PRICING)
    assert d1 == pytest.approx(0.7693, abs=1e-4)
    assert d2 == pytest.approx(0.6278, abs=1e-4)


def test_call_and_put_prices_of_the_textbook_example() -> None:
    # c = 42 · N(0,7693) - 40 e^(-0,05) · N(0,6278) = 4,76 ; p = 0,81
    assert option_price(OptionKind.CALL, 40.0, HULL_PRICING) == pytest.approx(4.76, abs=0.005)
    assert option_price(OptionKind.PUT, 40.0, HULL_PRICING) == pytest.approx(0.81, abs=0.005)


def test_greeks_of_the_textbook_call() -> None:
    greeks = option_greeks(OptionKind.CALL, 50.0, HULL_GREEKS)
    assert option_price(OptionKind.CALL, 50.0, HULL_GREEKS) == pytest.approx(2.40, abs=0.005)
    assert greeks.delta == pytest.approx(0.522, abs=5e-4)
    assert greeks.gamma == pytest.approx(0.066, abs=5e-4)
    # Hull : vega 12,1 pour +100 % de volatilité, soit 0,121 par point
    assert greeks.vega == pytest.approx(0.121, abs=5e-4)
    # Hull : theta -4,31 par an, soit -4,31 / 365 = -0,0118 par jour calendaire
    assert greeks.theta == pytest.approx(-0.0118, abs=5e-5)
    # Hull : rho 8,91 pour +100 % de taux, soit 0,0891 par point
    assert greeks.rho == pytest.approx(0.0891, abs=5e-4)


def test_put_greeks_follow_from_the_call() -> None:
    call = option_greeks(OptionKind.CALL, 50.0, HULL_GREEKS)
    put = option_greeks(OptionKind.PUT, 50.0, HULL_GREEKS)
    # Delta du put = delta du call - 1 ; gamma et vega identiques
    assert put.delta == pytest.approx(call.delta - 1)
    assert put.gamma == pytest.approx(call.gamma)
    assert put.vega == pytest.approx(call.vega)
    assert put.rho < 0 < call.rho


def test_normal_distribution_reference_values() -> None:
    assert normal_cdf(0.0) == pytest.approx(0.5)
    assert normal_cdf(1.96) == pytest.approx(0.975, abs=1e-4)
    assert normal_cdf(-1.645) == pytest.approx(0.05, abs=1e-4)


def test_payoff_at_expiry() -> None:
    assert payoff_at_expiry(OptionKind.CALL, 100.0, 110.0) == 10.0
    assert payoff_at_expiry(OptionKind.CALL, 100.0, 95.0) == 0.0
    assert payoff_at_expiry(OptionKind.PUT, 100.0, 90.0) == 10.0
    assert payoff_at_expiry(OptionKind.PUT, 100.0, 105.0) == 0.0


def test_invalid_market_inputs_are_refused() -> None:
    with pytest.raises(ValueError, match="strictement positifs"):
        MarketInputs(spot=42.0, years=0.0, rate=0.05, volatility=0.2)


MARKETS = st.builds(
    MarketInputs,
    spot=st.floats(10.0, 500.0),
    years=st.floats(1 / 365, 2.0),
    rate=st.floats(-0.02, 0.15),
    volatility=st.floats(0.05, 1.0),
)
MONEYNESS = st.floats(0.6, 1.4)


@given(MARKETS, MONEYNESS)
def test_put_call_parity(market: MarketInputs, moneyness: float) -> None:
    """c - p = S - K·e^(-rT), quels que soient le cours, la durée, le taux et la volatilité."""
    strike = market.spot * moneyness
    call = option_price(OptionKind.CALL, strike, market)
    put = option_price(OptionKind.PUT, strike, market)
    forward_gap = market.spot - strike * math.exp(-market.rate * market.years)
    assert call - put == pytest.approx(forward_gap, abs=1e-8 * market.spot)


@given(MARKETS, MONEYNESS)
def test_delta_is_the_slope_of_the_price(market: MarketInputs, moneyness: float) -> None:
    """Le delta est la pente du prix : écart de prix pour ±0,01 % du cours, divisé par l'écart."""
    strike = market.spot * moneyness
    step = market.spot * 1e-4
    higher = MarketInputs(market.spot + step, market.years, market.rate, market.volatility)
    lower = MarketInputs(market.spot - step, market.years, market.rate, market.volatility)
    slope = (
        option_price(OptionKind.CALL, strike, higher) - option_price(OptionKind.CALL, strike, lower)
    ) / (2 * step)
    assert option_greeks(OptionKind.CALL, strike, market).delta == pytest.approx(slope, abs=1e-4)
