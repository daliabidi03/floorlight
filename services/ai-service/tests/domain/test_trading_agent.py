"""Les règles de l'agent, vérifiées sur des exemples calculés à la main (F-AI-17, F-AI-18)."""

import itertools
import math

import numpy as np
import pytest

from app.domain.market_signals import Regime
from app.domain.trading_agent import (
    STRATEGY_OF_REGIME,
    AgentAction,
    Contribution,
    buy_and_hold_positions,
    crossover_positions,
    decision_reasons,
    drawdown_of,
    is_invested_after,
    performance_of,
    step_reward,
    value_curve,
)


class TestActions:
    @pytest.mark.parametrize(
        ("action", "before", "after"),
        [
            (AgentAction.HOLD, True, True),
            (AgentAction.HOLD, False, False),
            (AgentAction.BUY, False, True),
            (AgentAction.BUY, True, True),
            (AgentAction.SELL, True, False),
            (AgentAction.SELL, False, False),
        ],
    )
    def test_each_action_gives_its_position(
        self, action: AgentAction, before: bool, after: bool
    ) -> None:
        assert is_invested_after(action, before) is after


class TestReward:
    def test_a_new_high_only_earns_its_return(self) -> None:
        # ln(1,10 / 1,00) = 0,09531 ; aucune baisse
        assert step_reward(1.0, 1.1, 1.0, 0.0) == pytest.approx(math.log(1.1))

    def test_a_record_fall_costs_its_new_depth(self) -> None:
        # ln(0,90) = -0,10536 ; baisse record de 0 à 10 % : -1 x 0,10 ; total -0,20536
        assert step_reward(1.0, 0.9, 1.0, 0.0) == pytest.approx(math.log(0.9) - 0.1)

    def test_only_the_part_beyond_the_record_is_charged(self) -> None:
        # De 0,90 à 0,85 sous un plus haut de 1, record à 10 % : 5 points de plus à payer
        assert step_reward(0.9, 0.85, 1.0, 0.1) == pytest.approx(math.log(0.85 / 0.9) - 0.05)

    def test_a_fall_short_of_the_record_costs_nothing_more(self) -> None:
        # De 0,95 à 0,90 sous un plus haut de 1, record à 20 % : seul le rendement compte
        assert step_reward(0.95, 0.9, 1.0, 0.2) == pytest.approx(math.log(0.9 / 0.95))

    def test_climbing_back_under_the_high_adds_no_penalty(self) -> None:
        # De 0,90 à 0,95, sous un plus haut de 1 : la baisse se réduit, seul le rendement compte
        assert step_reward(0.9, 0.95, 1.0, 0.1) == pytest.approx(math.log(0.95 / 0.9))

    def test_a_whole_episode_adds_up_to_its_return_minus_its_maximum_drawdown(self) -> None:
        # 1 ; 1,2 ; 0,9 ; 1,1 : ln(1,1) = 0,09531 ; baisse maximale 1 - 0,9 / 1,2 = 25 %
        values = [1.0, 1.2, 0.9, 1.1]
        peak, worst, total = 1.0, 0.0, 0.0
        for before, after in itertools.pairwise(values):
            total += step_reward(before, after, peak, worst)
            peak = max(peak, after)
            worst = max(worst, drawdown_of(after, peak))
        assert total == pytest.approx(math.log(1.1) - 0.25)


class TestPerformance:
    def test_a_curve_measured_by_hand(self) -> None:
        values = np.array([1.0, 1.1, 0.99, 1.2])
        invested = np.array([True, True, True, False])

        result = performance_of(values, invested)

        assert result.total_return == pytest.approx(0.2)
        # Plus haut 1,10, creux 0,99 : (1,10 - 0,99) / 1,10 = 10 %
        assert result.max_drawdown == pytest.approx(0.1)
        # Un achat au départ, une vente au dernier jour
        assert result.trades == 2
        assert result.exposure == pytest.approx(0.75)

    def test_a_flat_curve_has_neither_risk_nor_sharpe(self) -> None:
        result = performance_of(np.ones(5), np.zeros(5, dtype=np.bool_))

        assert (result.total_return, result.sharpe, result.trades) == (0.0, 0.0, 0)


class TestValueCurve:
    def test_each_change_of_position_pays_its_cost(self) -> None:
        closes = np.array([100.0, 110.0, 121.0, 121.0])
        invested = np.array([True, True, False, False])
        costs = np.full(4, 0.01)

        values = value_curve(closes, invested, costs)

        # 1 x 0,99 (achat) x 1,10 = 1,089 ; x 1,10 = 1,1979 ; x 0,99 (vente) = 1,185921
        assert values.tolist() == pytest.approx([1.0, 1.089, 1.1979, 1.185921])

    def test_no_position_stays_at_one(self) -> None:
        values = value_curve(
            np.array([1.0, 2.0, 3.0]), np.zeros(3, dtype=np.bool_), np.full(3, 0.01)
        )

        assert values.tolist() == [1.0, 1.0, 1.0]


class TestReferences:
    def test_buy_and_hold_is_invested_every_day(self) -> None:
        assert buy_and_hold_positions(3).tolist() == [True, True, True]

    def test_the_crossover_follows_the_averages(self) -> None:
        rising = np.arange(1.0, 121.0)
        falling = rising[::-1].copy()

        assert crossover_positions(rising, 60, 62).tolist() == [True, True]
        assert crossover_positions(falling, 60, 62).tolist() == [False, False]

    def test_the_crossover_never_reads_a_future_close(self) -> None:
        closes = np.linspace(100, 160, 120)
        changed = closes.copy()
        changed[100:] = 1.0

        assert crossover_positions(closes, 60, 100).tolist() == (
            crossover_positions(changed, 60, 100).tolist()
        )

    def test_the_crossover_stays_out_before_it_has_fifty_sessions(self) -> None:
        assert crossover_positions(np.arange(1.0, 40.0), 0, 10).tolist() == [False] * 10


def test_every_regime_has_its_strategy() -> None:
    assert set(STRATEGY_OF_REGIME) == set(Regime)


def test_a_decision_reads_in_plain_french_with_its_two_strongest_reasons() -> None:
    contributions = [
        Contribution("rsi_14", 72.0, 0.02),
        Contribution("rendement_5j", 0.03, -0.11),
        Contribution("sentiment_actif_7j", 0.4, 0.07),
    ]

    assert decision_reasons(contributions) == (
        "Surtout le sentiment des actualités sur l'actif, puis le RSI sur 14 séances."
    )


def test_a_decision_that_nothing_pushes_says_so() -> None:
    assert decision_reasons([Contribution("rsi_14", 72.0, -0.02)]) == (
        "Aucune variable ne se détache : l'agent suit sa préférence moyenne."
    )
