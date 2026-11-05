"""Cibles du score des actifs (F-AI-09) : calcul à la main et absence de fuite d'information."""

import math

import numpy as np
import pytest

from app.domain.asset_scores import (
    HORIZON_SESSIONS,
    annualized_future_volatility,
    asset_rows,
    merged_panel,
)
from app.domain.trend_features import WARM_UP

SESSIONS = 120


def days(count: int) -> list[str]:
    return [f"jour-{index:03d}" for index in range(count)]


def alternating_closes(count: int, amplitude: float) -> list[float]:
    closes = [100.0]
    for index in range(count - 1):
        closes.append(closes[-1] * math.exp(amplitude if index % 2 == 0 else -amplitude))
    return closes


def test_the_future_volatility_matches_a_hand_computed_example() -> None:
    # 20 rendements alternant ±1 % : moyenne 0, écart type √(20 . 0,0001 / 19) = 1,02598 %,
    # soit 1,02598 % . √252 = 16,287 % par an
    closes = np.array(alternating_closes(21, 0.01))
    assert annualized_future_volatility(closes, 0, 20) == pytest.approx(0.16287, abs=1e-4)


def test_the_last_sessions_have_no_known_target() -> None:
    panel = asset_rows("KO", days(SESSIONS), alternating_closes(SESSIONS, 0.01), [1.0] * SESSIONS)

    assert len(panel.days) == SESSIONS - WARM_UP
    assert np.isnan(panel.future_returns[-HORIZON_SESSIONS:]).all()
    assert np.isnan(panel.future_volatilities[-HORIZON_SESSIONS:]).all()
    assert not np.isnan(panel.future_volatilities[-HORIZON_SESSIONS - 1])
    assert panel.labelled_rows().size == SESSIONS - WARM_UP - HORIZON_SESSIONS


def test_a_day_of_the_target_changes_nothing_in_the_features_of_earlier_days() -> None:
    closes = alternating_closes(SESSIONS, 0.01)
    changed = [*closes[:100], *[close * 3 for close in closes[100:]]]
    first = asset_rows("KO", days(SESSIONS), closes, [1.0] * SESSIONS)
    second = asset_rows("KO", days(SESSIONS), changed, [1.0] * SESSIONS)

    known = 100 - WARM_UP
    assert np.array_equal(first.features[:known], second.features[:known])


def test_instruments_are_stacked_line_by_line() -> None:
    first = asset_rows("KO", days(90), alternating_closes(90, 0.01), [1.0] * 90)
    second = asset_rows("GC", days(80), alternating_closes(80, 0.02), [1.0] * 80)

    panel = merged_panel([first, second])

    assert panel.symbols.count("KO") == 90 - WARM_UP
    assert panel.symbols.count("GC") == 80 - WARM_UP
    assert panel.features.shape[0] == len(panel.days) == panel.future_returns.size
    expected = first.features[0, 3] * math.sqrt(252)
    assert panel.current_volatilities()[0] == pytest.approx(expected)
