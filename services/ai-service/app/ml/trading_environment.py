"""L'environnement Gymnasium de l'agent (IA-AGT-01, ADR-028 D13).

Le même modèle d'exécution que le trading manuel et le backtest (`simulate_execution`) : un
changement de position paie la fourchette, l'impact et les frais de cette journée-là. L'agent décide
à la clôture t, sur ce qui est connu à t, et touche le rendement de t à t+1.
"""

import math
from dataclasses import dataclass
from decimal import Decimal
from typing import Any

import gymnasium as gym
import numpy as np
import numpy.typing as npt
from gymnasium import spaces

from app.domain.trading_agent import (
    TRADING_DAYS_PER_YEAR,
    AgentAction,
    drawdown_of,
    is_invested_after,
    step_reward,
)
from floorlight_execution_model import (
    DEFAULT_PARAMETERS,
    AssetClass,
    MarketSnapshot,
    OrderSide,
    OrderToExecute,
    OrderType,
    simulate_execution,
)

FloatArray = npt.NDArray[np.float64]

# Le capital virtuel qui mesure les coûts : l'impact d'un ordre dépend de sa taille
REFERENCE_CAPITAL = Decimal(100_000)
# Pas de cotation et quotité assez fins pour qu'un arrondi ne déforme pas le coût mesuré
FINE_TICK = Decimal("0.0001")
FINE_LOT = Decimal("0.0001")
MINIMUM_VOLATILITY = Decimal("0.0001")


def execution_cost_ratio(
    asset_class: AssetClass, price: float, annual_volatility: float, daily_volume: float
) -> float:
    """Ce qu'un ordre au marché du capital de référence coûte ce jour-là, en part du montant :
    fourchette, impact et frais, calculés par le modèle d'exécution unique."""
    parameters = DEFAULT_PARAMETERS[asset_class]
    last = Decimal(str(round(price, 4)))
    volume = (
        Decimal(str(round(daily_volume, 2)))
        if daily_volume > 0
        else parameters.default_daily_volume
    )
    market = MarketSnapshot(
        price=last,
        tick_size=FINE_TICK,
        lot_size=FINE_LOT,
        annual_volatility=max(Decimal(str(round(annual_volatility, 6))), MINIMUM_VOLATILITY),
        # Un ordre n'est pas coupé en deux ici : seul son coût compte
        average_daily_volume=max(volume, (REFERENCE_CAPITAL / last) * 100),
        is_session_open=True,
    )
    order = OrderToExecute(OrderSide.BUY, OrderType.MARKET, REFERENCE_CAPITAL / last)
    fill = simulate_execution(order, market, parameters).fill
    if fill is None:
        raise ValueError("Un ordre au marché s'exécute toujours pendant la séance")
    return float((fill.spread_cost + fill.impact_cost + fill.commission) / fill.notional)


def cost_ratios_of(
    asset_class: AssetClass, closes: FloatArray, volumes: FloatArray, daily_volatility: FloatArray
) -> FloatArray:
    """Le coût d'un changement de position, jour par jour."""
    annual_factor = math.sqrt(TRADING_DAYS_PER_YEAR)
    return np.asarray(
        [
            execution_cost_ratio(asset_class, price, volatility * annual_factor, volume)
            for price, volume, volatility in zip(closes, volumes, daily_volatility, strict=True)
        ],
        dtype=np.float64,
    )


@dataclass(frozen=True)
class AgentMarket:
    """Les séances vues par l'agent : `features` sont déjà centrées et réduites."""

    closes: FloatArray
    features: FloatArray
    cost_ratios: FloatArray

    def observation(self, today: int, is_invested: bool) -> npt.NDArray[np.float32]:
        return np.append(self.features[today], float(is_invested)).astype(np.float32)


class TradingEnvironment(gym.Env[npt.NDArray[np.float32], np.int64]):
    """Un épisode parcourt toutes les séances données, de la première à la dernière."""

    def __init__(self, market: AgentMarket) -> None:
        self.market = market
        size = market.features.shape[1] + 1
        self.observation_space = spaces.Box(-np.inf, np.inf, (size,), np.float32)
        self.action_space = spaces.Discrete(len(AgentAction))
        self.today = 0
        self.is_invested = False
        self.value = 1.0
        self.peak = 1.0
        self.worst_drawdown = 0.0

    def reset(
        self, *, seed: int | None = None, options: dict[str, Any] | None = None
    ) -> tuple[npt.NDArray[np.float32], dict[str, Any]]:
        super().reset(seed=seed)
        self.today = 0
        self.is_invested = False
        self.value = 1.0
        self.peak = 1.0
        self.worst_drawdown = 0.0
        return self.market.observation(self.today, self.is_invested), {}

    def step(
        self, action: np.int64
    ) -> tuple[npt.NDArray[np.float32], float, bool, bool, dict[str, Any]]:
        value_before = self.value
        wanted = is_invested_after(AgentAction(int(action)), self.is_invested)
        if wanted != self.is_invested:
            self.value *= 1 - float(self.market.cost_ratios[self.today])
            self.is_invested = wanted
        closes = self.market.closes
        if self.is_invested:
            self.value *= float(closes[self.today + 1] / closes[self.today])
        reward = step_reward(value_before, self.value, self.peak, self.worst_drawdown)
        self.peak = max(self.peak, self.value)
        self.worst_drawdown = max(self.worst_drawdown, drawdown_of(self.value, self.peak))
        self.today += 1
        is_finished = self.today >= len(closes) - 1
        return self.market.observation(self.today, self.is_invested), reward, is_finished, False, {}
