"""Régimes et z-scores (F-AI-06, F-AI-07) : calculs à la main et absence de fuite d'information."""

import math
from itertools import pairwise

import numpy as np
import pytest
from hypothesis import given, settings
from hypothesis import strategies as st

from app.domain.market_signals import (
    REGIME_WARM_UP,
    ZSCORE_THRESHOLD,
    ZSCORE_WINDOW,
    Regime,
    regime_spans,
    regimes_by_day,
    zscore_anomalies,
    zscore_of_day,
)


def days(count: int) -> list[str]:
    return [f"jour-{index:03d}" for index in range(count)]


def alternating_closes(count: int, amplitude: float, drift: float = 0.0) -> list[float]:
    """Une séance sur deux en hausse, l'autre en baisse : la volatilité vaut l'amplitude."""
    closes = [100.0]
    for index in range(count - 1):
        move = amplitude if index % 2 == 0 else -amplitude
        closes.append(closes[-1] * math.exp(move + drift))
    return closes


def test_zscore_matches_a_hand_computed_example() -> None:
    # 60 rendements alternant +1 % et -1 % : moyenne 0, écart type sur 59 degrés 1,00844 %.
    # Un rendement de +5 % est donc à 5 / 1,00844 = 4,958 écarts types.
    returns = np.array([0.01 if index % 2 == 0 else -0.01 for index in range(60)] + [0.05])
    assert zscore_of_day(returns, ZSCORE_WINDOW) == pytest.approx(4.958, abs=0.001)


def test_the_tested_day_does_not_enter_its_own_window() -> None:
    returns = np.array([0.01 if index % 2 == 0 else -0.01 for index in range(60)] + [0.05])
    calm = zscore_of_day(returns, ZSCORE_WINDOW)
    returns[ZSCORE_WINDOW] = 0.5
    # Dix fois le choc : dix fois l'écart, ce que masquerait une fenêtre qui l'inclut
    assert zscore_of_day(returns, ZSCORE_WINDOW) == pytest.approx((calm or 0) * 10)


def test_a_shock_is_reported_on_its_day_with_its_sign() -> None:
    closes = alternating_closes(80, 0.01)
    closes[70:] = [close * math.exp(-0.08) for close in closes[70:]]

    anomalies = zscore_anomalies(days(80), closes)

    assert [anomaly.day for anomaly in anomalies] == ["jour-070"]
    assert anomalies[0].z_score <= -ZSCORE_THRESHOLD
    assert anomalies[0].log_return == pytest.approx(-0.09, abs=0.02)


def test_a_flat_series_has_no_anomaly() -> None:
    assert zscore_anomalies(days(80), [100.0] * 80) == []


def test_a_steady_rise_is_a_calm_rise() -> None:
    closes = alternating_closes(120, 0.01, drift=0.002)

    regimes = regimes_by_day(days(120), closes)

    assert regimes[0].day == f"jour-{REGIME_WARM_UP:03d}"
    assert {item.regime for item in regimes} == {Regime.CALM_RISE}
    assert regimes[-1].trend_gap > 0
    assert regimes[-1].volatility_ratio == pytest.approx(1.0, abs=0.02)


def test_a_fall_with_wider_moves_is_an_agitated_fall() -> None:
    calm = alternating_closes(140, 0.005, drift=0.001)
    stormy = alternating_closes(40, 0.03, drift=-0.012)
    closes = calm + [calm[-1] * close / stormy[0] for close in stormy[1:]]

    regimes = regimes_by_day(days(len(closes)), closes)

    assert regimes[0].regime == Regime.CALM_RISE
    assert regimes[-1].regime == Regime.AGITATED_FALL
    assert regimes[-1].volatility_ratio >= 1.25


def test_a_short_series_has_no_regime() -> None:
    assert regimes_by_day(days(REGIME_WARM_UP), [100.0] * REGIME_WARM_UP) == []


def test_periods_group_consecutive_days_of_a_regime() -> None:
    calm = alternating_closes(140, 0.005, drift=0.001)
    stormy = alternating_closes(40, 0.03, drift=-0.012)
    closes = calm + [calm[-1] * close / stormy[0] for close in stormy[1:]]
    regimes = regimes_by_day(days(len(closes)), closes)

    spans = regime_spans(regimes)

    assert sum(span.sessions for span in spans) == len(regimes)
    assert spans[0].first_day == regimes[0].day
    assert spans[-1].last_day == regimes[-1].day
    assert all(first.regime != second.regime for first, second in pairwise(spans))


@settings(max_examples=30, deadline=None)
@given(
    cut=st.integers(min_value=REGIME_WARM_UP + 5, max_value=170),
    factor=st.floats(min_value=0.5, max_value=2.0),
)
def test_changing_the_future_changes_no_past_signal(cut: int, factor: float) -> None:
    generator = np.random.default_rng(7)
    closes = list(100 * np.exp(np.cumsum(generator.normal(0, 0.012, 180))))
    changed = closes[:cut] + [close * factor for close in closes[cut:]]
    names = days(len(closes))

    before = [item for item in regimes_by_day(names, closes) if item.day < names[cut]]
    after = [item for item in regimes_by_day(names, changed) if item.day < names[cut]]

    assert before == after
    known = [item for item in zscore_anomalies(names, closes) if item.day < names[cut]]
    assert known == [item for item in zscore_anomalies(names, changed) if item.day < names[cut]]
