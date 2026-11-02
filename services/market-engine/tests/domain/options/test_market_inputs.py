"""Volatilité historique et taux continu donnés au modèle (F-OPT-03), calculés à la main."""

import math

import pytest

from app.domain.options.market_inputs import (
    MIN_VOLATILITY_RETURNS,
    continuous_rate,
    historical_volatility,
    log_returns,
)


def alternating_closes(count: int, step: float) -> list[float]:
    """Clôtures dont les rendements logarithmiques valent +step, -step, +step…"""
    return [100.0 * math.exp(step if index % 2 else 0.0) for index in range(count + 1)]


def test_log_returns() -> None:
    assert log_returns([100.0, 110.0, 99.0]) == pytest.approx([math.log(1.1), math.log(0.9)])


def test_historical_volatility_of_alternating_moves() -> None:
    # 60 rendements de ±1 %, de moyenne nulle : écart-type 0,01 · √(60/59), fois √252 = 16,01 %
    volatility = historical_volatility(alternating_closes(60, 0.01))
    assert volatility == pytest.approx(0.01 * math.sqrt(60 / 59) * math.sqrt(252))
    assert volatility == pytest.approx(0.1601, abs=1e-4)


def test_too_short_or_flat_histories_give_no_volatility() -> None:
    assert historical_volatility(alternating_closes(MIN_VOLATILITY_RETURNS - 1, 0.01)) is None
    assert historical_volatility([100.0] * (MIN_VOLATILITY_RETURNS + 1)) is None


def test_continuous_rate_of_an_annual_rate() -> None:
    # ln(1,04) = 3,922 % : un peu moins que le taux annuel
    assert continuous_rate(0.04) == pytest.approx(0.039221, abs=1e-6)
    assert continuous_rate(0.0) == 0.0
