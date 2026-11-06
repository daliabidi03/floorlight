"""L'agent apprend sans fuite d'information, et une graine donne toujours les mêmes décisions."""

import numpy as np
import pytest

from app.ml.trading_agent import (
    AgentAlgorithm,
    action_probabilities,
    read_decisions,
    split_market,
    train_model,
)
from app.ml.trading_environment import AgentMarket

NAMES = ("rendement_1j", "rendement_5j", "rsi_14")
SHORT_TRAINING = 600


def series(sessions: int = 120) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    closes = 100 * np.cumprod(1 + 0.001 + 0.01 * np.sin(np.arange(sessions) / 5))
    raw = np.column_stack(
        [np.sin(np.arange(sessions) / 3), np.cos(np.arange(sessions) / 7), np.arange(sessions)]
    ).astype(np.float64)
    return closes, raw, np.full(sessions, 0.001)


def train_part() -> AgentMarket:
    closes, raw, costs = series()
    return split_market(closes, raw, costs, 40).train


class TestNoLeak:
    def test_the_scale_never_reads_the_test_sessions(self) -> None:
        closes, raw, costs = series()
        changed = raw.copy()
        changed[80:] = 1_000_000.0

        first = split_market(closes, raw, costs, 40)
        second = split_market(closes, changed, costs, 40)

        assert first.feature_means.tolist() == second.feature_means.tolist()
        assert first.train.features.tolist() == second.train.features.tolist()

    def test_the_two_periods_follow_each_other_without_overlap(self) -> None:
        closes, raw, costs = series()

        split = split_market(closes, raw, costs, 40)

        assert len(split.train.closes) == 80
        assert len(split.test.closes) == 40
        assert split.test.closes[0] == closes[80]

    def test_a_decision_never_changes_when_a_later_session_changes(self) -> None:
        closes, raw, costs = series()
        split = split_market(closes, raw, costs, 40)
        model = train_model(AgentAlgorithm.PPO, split.train, seed=3, steps=SHORT_TRAINING)
        changed = raw.copy()
        changed[110:] = 1_000_000.0
        later = split_market(closes, changed, costs, 40)

        before = read_decisions(model, split.test, NAMES, raw[80:], split.train.features, 11)
        after = read_decisions(model, later.test, NAMES, changed[80:], later.train.features, 11)

        assert [item.action for item in before[:30]] == [item.action for item in after[:30]]


@pytest.mark.parametrize("algorithm", list(AgentAlgorithm))
class TestTraining:
    def test_the_same_seed_gives_the_same_decisions(self, algorithm: AgentAlgorithm) -> None:
        closes, raw, costs = series()
        split = split_market(closes, raw, costs, 40)

        first = train_model(algorithm, split.train, seed=7, steps=SHORT_TRAINING)
        second = train_model(algorithm, split.train, seed=7, steps=SHORT_TRAINING)

        one = read_decisions(first, split.test, NAMES, raw[80:], split.train.features, 11)
        other = read_decisions(second, split.test, NAMES, raw[80:], split.train.features, 11)
        assert [item.action for item in one] == [item.action for item in other]
        assert [item.confidence for item in one] == pytest.approx(
            [item.confidence for item in other]
        )

    def test_each_decision_has_its_confidence_and_its_reasons(
        self, algorithm: AgentAlgorithm
    ) -> None:
        closes, raw, costs = series()
        split = split_market(closes, raw, costs, 40)
        model = train_model(algorithm, split.train, seed=11, steps=SHORT_TRAINING)

        decisions = read_decisions(model, split.test, NAMES, raw[80:], split.train.features, 11)

        assert len(decisions) == 40
        assert all(0 <= item.confidence <= 1 for item in decisions)
        assert all(
            [part.feature for part in item.contributions] == list(NAMES) for item in decisions
        )

    def test_the_contributions_add_up_to_the_confidence(self, algorithm: AgentAlgorithm) -> None:
        closes, raw, costs = series()
        split = split_market(closes, raw, costs, 40)
        model = train_model(algorithm, split.train, seed=11, steps=SHORT_TRAINING)

        decisions = read_decisions(model, split.test, NAMES, raw[80:], split.train.features, 11)

        for item in decisions:
            explained = item.base_confidence + sum(part.effect for part in item.contributions)
            assert explained == pytest.approx(item.confidence, abs=1e-6)

    def test_lime_checks_the_position_changes_and_the_last_session(
        self, algorithm: AgentAlgorithm
    ) -> None:
        closes, raw, costs = series()
        split = split_market(closes, raw, costs, 40)
        model = train_model(algorithm, split.train, seed=11, steps=SHORT_TRAINING)

        decisions = read_decisions(model, split.test, NAMES, raw[80:], split.train.features, 11)

        assert set(decisions[-1].lime_weights) == set(NAMES)
        was_invested = False
        for item in decisions[:-1]:
            assert bool(item.lime_weights) == (item.is_invested != was_invested)
            was_invested = item.is_invested


def test_the_probabilities_of_an_action_add_up_to_one() -> None:
    model = train_model(AgentAlgorithm.DQN, train_part(), seed=5, steps=SHORT_TRAINING)
    observation = train_part().observation(0, False)[np.newaxis, :]

    probabilities = action_probabilities(model, observation)

    assert probabilities.shape == (1, 3)
    assert probabilities.sum() == pytest.approx(1.0)
