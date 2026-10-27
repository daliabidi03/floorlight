"""Historique synthétique : jours ouvrés, raccord exact au prix de référence, bougies cohérentes."""

import math
from datetime import date
from decimal import Decimal

import numpy as np
import pytest

from app.domain.synthetic_history import (
    bond_candles,
    business_days_before,
    candles_from_closes,
    daily_closes_backward,
    factor_paths_backward,
)


def test_only_business_days_before_the_end_date_are_kept() -> None:
    # Lundi 26/10/2026 : les 3 jours ouvrés précédents sont mercredi, jeudi et vendredi.
    assert business_days_before(date(2026, 10, 26), 3) == [
        date(2026, 10, 21),
        date(2026, 10, 22),
        date(2026, 10, 23),
    ]


def test_the_path_ends_exactly_on_the_reference_price() -> None:
    closes = daily_closes_backward(91.18, 0.06, 0.19, 1_260, np.random.default_rng(1))

    assert len(closes) == 1_260
    assert closes[-1] == 91.18
    assert all(close > 0 for close in closes)


def test_without_volatility_the_path_follows_the_drift_backward() -> None:
    # Volatilité nulle, dérive de 25,2 %/an : 0,1 % par jour ; 4 jours en arrière : 100 · e^(-0,004)
    closes = daily_closes_backward(100.0, 0.252, 0.0, 5, np.random.default_rng(1))

    assert closes[0] == pytest.approx(100 * math.exp(-0.004))
    assert closes[-1] == 100.0


def test_daily_candles_are_consistent_and_rounded_to_the_tick() -> None:
    days = business_days_before(date(2026, 10, 27), 250)
    closes = daily_closes_backward(91.18, 0.06, 0.19, 250, np.random.default_rng(2))

    candles = candles_from_closes(
        days, closes, 0.19, 1_000_000, Decimal("0.01"), np.random.default_rng(3)
    )

    assert len(candles) == 250
    assert candles[-1].close == Decimal("91.18")
    for candle in candles:
        assert candle.low <= min(candle.open, candle.close)
        assert candle.high >= max(candle.open, candle.close)
        assert candle.close == candle.close.quantize(Decimal("0.01"))
        assert candle.volume > 0


def test_a_currency_pair_has_no_volume() -> None:
    days = business_days_before(date(2026, 10, 27), 10)
    closes = daily_closes_backward(1.113, 0.0, 0.06, 10, np.random.default_rng(4))

    candles = candles_from_closes(
        days, closes, 0.06, 0, Decimal("0.00001"), np.random.default_rng(5)
    )

    assert {candle.volume for candle in candles} == {0}


def test_curve_factors_end_on_today_s_curve() -> None:
    path = factor_paths_backward(
        (0.053, -0.012, 0.0),
        (0.05, -0.01, 0.0),
        0.5,
        (0.008, 0.01, 0.015),
        100,
        np.random.default_rng(6),
    )

    assert len(path) == 100
    assert path[-1] == (0.053, -0.012, 0.0)


def test_a_bond_candle_opens_at_the_previous_close() -> None:
    days = business_days_before(date(2026, 10, 27), 3)
    factors = [(0.05, 0.0, 0.0), (0.06, 0.0, 0.0), (0.05, 0.0, 0.0)]

    candles = bond_candles(days, factors, lambda _day, f: 100 - 100 * f[0], Decimal("0.001"))

    assert [c.close for c in candles] == [Decimal("95.000"), Decimal("94.000"), Decimal("95.000")]
    assert candles[1].open == Decimal("95.000")
    assert candles[1].low == Decimal("94.000")
