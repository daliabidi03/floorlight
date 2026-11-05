"""Répartitions proposées (F-AI-14, F-AI-15, F-AI-16) : calculs à la main."""

import numpy as np
import pytest

from app.domain.portfolio_optimisation import (
    backtest,
    backtest_scores,
    max_weight_of,
    mean_variance_weights,
    portfolio_volatility,
    risk_parity_weights,
    risk_shares,
)

# Deux actifs sans corrélation : 10 % et 20 % de volatilité par an
UNCORRELATED = np.array([[0.01, 0.0], [0.0, 0.04]])
CORRELATED = np.array([[0.04, 0.012, 0.0], [0.012, 0.09, 0.03], [0.0, 0.03, 0.01]])


def test_volatility_of_two_uncorrelated_assets() -> None:
    weights = np.array([0.5, 0.5])

    # Racine de 0,25 fois 0,01 plus 0,25 fois 0,04, soit de 0,0125
    assert portfolio_volatility(weights, UNCORRELATED) == pytest.approx(0.1118, abs=1e-4)


def test_risk_shares_add_up_to_one_and_follow_the_riskier_asset() -> None:
    shares = risk_shares(np.array([0.5, 0.5]), UNCORRELATED)

    # 0,0025 et 0,01 sur 0,0125
    assert shares == pytest.approx([0.2, 0.8])


def test_risk_parity_of_uncorrelated_assets_is_inverse_volatility() -> None:
    weights = risk_parity_weights(UNCORRELATED)

    # 1/0,10 et 1/0,20, ramenés à 1
    assert weights == pytest.approx([2 / 3, 1 / 3], abs=1e-6)


def test_risk_parity_gives_each_asset_the_same_risk() -> None:
    weights = risk_parity_weights(CORRELATED)

    assert weights.sum() == pytest.approx(1.0)
    assert risk_shares(weights, CORRELATED) == pytest.approx([1 / 3] * 3, abs=1e-5)


def test_mean_variance_matches_the_closed_form() -> None:
    expected = np.array([0.05, 0.10])

    weights = mean_variance_weights(expected, UNCORRELATED, cap=1.0)

    # w1 = ((0,05 - 0,10) / 4 + 0,04) / 0,05 = 0,55
    assert weights == pytest.approx([0.55, 0.45], abs=1e-4)


def test_mean_variance_respects_the_cap_and_never_sells_short() -> None:
    expected = np.array([0.60, 0.01, -0.40])

    weights = mean_variance_weights(expected, CORRELATED, cap=0.5)

    assert weights.sum() == pytest.approx(1.0)
    assert weights.max() <= 0.5 + 1e-6
    assert weights.min() >= -1e-9


def test_the_cap_loosens_when_there_are_few_lines() -> None:
    assert max_weight_of(2) == 1.0
    assert max_weight_of(4) == 0.5
    assert max_weight_of(10) == 0.4


def test_backtest_scores_match_a_hand_computed_series() -> None:
    daily = np.array([0.10, -0.50, 1.00])

    scores = backtest_scores(daily)

    # La richesse passe par 1,1 puis 0,55 puis 1,1 : perte maximale de moitié
    assert scores.total_return == pytest.approx(0.10)
    assert scores.max_drawdown == pytest.approx(0.50)


def test_backtest_decides_with_the_past_only() -> None:
    generator = np.random.default_rng(3)
    returns = generator.normal(0.0, 0.01, (120, 3))
    seen: list[int] = []

    def equal(history: np.ndarray) -> np.ndarray:
        seen.append(len(history))
        return np.full(3, 1 / 3)

    daily = backtest(returns, equal, lookback=60, step=20)

    assert seen == [60, 80, 100]
    assert len(daily) == 60
    changed = returns.copy()
    changed[100:] += 0.5

    def first_block_only(history: np.ndarray) -> np.ndarray:
        return equal(history)

    assert (backtest(changed, first_block_only, lookback=60, step=20)[:40] == daily[:40]).all()
