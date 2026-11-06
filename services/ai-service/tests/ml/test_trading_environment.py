"""L'environnement de l'agent : le modèle d'exécution unique, et rien du lendemain à l'écran."""

import numpy as np
import pytest
from gymnasium.utils.env_checker import check_env

from app.domain.trading_agent import AgentAction
from app.ml.trading_environment import (
    AgentMarket,
    TradingEnvironment,
    cost_ratios_of,
    execution_cost_ratio,
)
from floorlight_execution_model import AssetClass


def market(closes: list[float], cost: float = 0.0) -> AgentMarket:
    prices = np.asarray(closes, dtype=np.float64)
    features = np.tile(np.array([[0.5, -0.5]], dtype=np.float64), (len(closes), 1))
    return AgentMarket(prices, features, np.full(len(closes), cost))


class TestExecutionCost:
    def test_the_cost_of_an_order_comes_from_the_execution_model(self) -> None:
        # Actions : demi-fourchette de 5 points (2,5 points), frais de 10 points, un peu d'impact
        ratio = execution_cost_ratio(AssetClass.EQUITY, 100.0, 0.25, 10_000_000.0)

        assert 0.00125 < ratio < 0.003

    def test_a_large_order_on_a_thin_market_costs_more(self) -> None:
        deep = execution_cost_ratio(AssetClass.EQUITY, 100.0, 0.25, 100_000_000.0)
        thin = execution_cost_ratio(AssetClass.EQUITY, 100.0, 0.25, 110_000.0)

        assert thin > deep

    def test_a_series_without_published_volume_takes_the_default_of_its_class(self) -> None:
        ratios = cost_ratios_of(
            AssetClass.FOREX,
            np.array([1.08, 1.09]),
            np.array([0.0, 0.0]),
            np.array([0.005, 0.005]),
        )

        assert ratios.shape == (2,)
        assert (ratios > 0).all()


class TestEnvironment:
    def test_it_follows_the_gymnasium_contract(self) -> None:
        check_env(TradingEnvironment(market([100.0, 101.0, 102.0, 103.0])), skip_render_check=True)

    def test_an_investment_earns_the_next_session_and_pays_its_cost(self) -> None:
        env = TradingEnvironment(market([100.0, 110.0, 121.0], cost=0.01))
        env.reset()

        _, reward, is_finished, _, _ = env.step(np.int64(AgentAction.BUY))

        # 1 x 0,99 x 1,10 = 1,089
        assert env.value == pytest.approx(1.089)
        assert reward == pytest.approx(np.log(1.089))
        assert is_finished is False

    def test_staying_out_earns_nothing(self) -> None:
        env = TradingEnvironment(market([100.0, 200.0, 300.0]))
        env.reset()

        _, reward, _, _, _ = env.step(np.int64(AgentAction.HOLD))

        assert (env.value, reward) == (1.0, 0.0)

    def test_a_fall_already_paid_for_is_not_charged_twice(self) -> None:
        env = TradingEnvironment(market([100.0, 80.0, 90.0, 80.0, 70.0], cost=0.0))
        env.reset()

        env.step(np.int64(AgentAction.BUY))
        env.step(np.int64(AgentAction.HOLD))
        _, back_to_the_low, _, _, _ = env.step(np.int64(AgentAction.HOLD))
        _, new_record, _, _, _ = env.step(np.int64(AgentAction.HOLD))

        assert back_to_the_low == pytest.approx(np.log(80 / 90))
        # De 20 % à 30 % de baisse : 10 points de plus à payer
        assert new_record == pytest.approx(np.log(70 / 80) - 0.1)
