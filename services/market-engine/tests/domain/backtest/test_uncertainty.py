"""Le test face à l'incertitude (EXT-35), sur des exemples calculés à la main."""

from datetime import date, timedelta
from decimal import Decimal

import numpy as np
import pytest

from app.domain.backtest.engine import DailyBar
from app.domain.backtest.uncertainty import (
    calibrate_gbm,
    calibrate_merton,
    gbm_path_step,
    log_returns,
    loss_probability,
    simulated_bars,
    verdict_of,
    walk_forward_windows,
    worst_share_average,
)


def test_gbm_is_calibrated_on_log_returns_with_the_ito_correction() -> None:
    # m = 0,005 ; s² = (0,005² + 0,015² + 0,015² + 0,005²) / 3 = 0,0005 / 3 ; μ = m + s²/2
    calibration = calibrate_gbm(np.array([0.01, -0.01, 0.02, 0.0]))

    assert calibration.volatility == pytest.approx(0.0129099, abs=1e-6)
    assert calibration.drift == pytest.approx(0.005 + 0.0005 / 3 / 2)


def test_merton_sees_the_extreme_session_as_a_jump_and_the_others_as_diffusion() -> None:
    ordinary = [0.01, -0.01] * 50
    calibration = calibrate_merton(np.array([*ordinary, -0.2]))

    assert calibration.jump_intensity == pytest.approx(1 / 101)
    assert calibration.jump_mean == pytest.approx(-0.2)
    assert calibration.jump_volatility == 0.0
    assert calibration.volatility == pytest.approx(np.std(ordinary, ddof=1))


def test_a_synthetic_path_keeps_the_real_calendar_and_its_warm_up_sessions() -> None:
    days = [date(2026, 1, 5) + timedelta(days=index) for index in range(6)]
    bars = [DailyBar(day, Decimal(100), Decimal(100 + index)) for index, day in enumerate(days)]
    step = gbm_path_step(calibrate_gbm(log_returns(bars, 1)))

    path = simulated_bars(bars, 2, step, np.random.default_rng(7))

    assert [bar.day for bar in path] == days
    assert path[:2] == bars[:2]
    assert path[2].open == bars[1].close.quantize(Decimal("0.00000001"))
    again = simulated_bars(bars, 2, step, np.random.default_rng(7))
    assert again == path


def test_walk_forward_cuts_the_period_into_four_successive_windows() -> None:
    assert walk_forward_windows(10, 50) == [(10, 20), (20, 30), (30, 40), (40, 50)]


def test_loss_probability_and_average_of_the_worst_five_percent() -> None:
    returns = np.array([-0.10, 0.05, 0.20, -0.02])
    assert loss_probability(returns) == 0.5
    # 4 histoires : 5 % en arrondi supérieur, la pire seule
    assert worst_share_average(returns) == -0.10
    many = np.arange(1, 41) / 100
    # 40 histoires : les 2 pires, 0,01 et 0,02
    assert worst_share_average(many) == pytest.approx(0.015)


def test_the_verdict_is_robust_only_when_every_applicable_criterion_is_met() -> None:
    returns = np.array([0.05, 0.10, -0.02, 0.08, 0.01])

    robust = verdict_of(returns, [0.02, -0.01, 0.03, 0.01], 0.04, [0.03, 0.01])
    assert robust.is_robust is True
    assert robust.criteria[0].explanation.startswith("20 % des histoires finissent en perte")

    fragile = verdict_of(returns, [0.02, -0.01, -0.03, -0.01], -0.005, [])
    assert fragile.is_robust is False
    assert fragile.sentence.startswith("Fragile : sous-périodes, frais doublés ;")
    assert fragile.criteria[3].is_met is None
