"""Les outils du joueur de la Salle des jeux (EXT-39, ADR-047 D4).

Trois avis sur un actif de la partie, tirés des seules séances déjà jouées, jamais du futur :

- ce que projettent trois modèles mathématiques (GBM, Merton, Ornstein-Uhlenbeck), calibrés sur
  ces séances, pour les 5 séances suivantes (F-GAM-05) ;
- ce que décident les stratégies du module Stratégies, réglées pour une partie courte (F-GAM-06) ;
- ce que choisit un agent d'apprentissage par renforcement, entraîné à l'instant sur des histoires
  synthétiques calibrées sur ces séances, comparé à « rester investi » (F-GAM-07).

Le joueur décide toujours lui-même : ses ordres passent par le même modèle d'exécution que le
trading (fourchette, frais, impact).
"""

import math
from collections.abc import Callable, Mapping, Sequence
from dataclasses import dataclass
from decimal import Decimal
from enum import StrEnum

import numpy as np

from app.domain.backtest.engine import decide_at_close
from app.domain.backtest.library import (
    MEAN_REVERSION,
    MOMENTUM,
    MOVING_AVERAGE_CROSSOVER,
    RSI_REVERSAL,
    find_template,
)
from app.domain.backtest.uncertainty import (
    calibrate_gbm,
    calibrate_merton,
    gbm_path_step,
    merton_path_step,
)
from app.domain.price_models import ornstein_uhlenbeck_step
from floorlight_execution_model import OrderSide

PriceStep = Callable[[float, np.random.Generator], float]

# F-GAM-05 : 500 chemins de 5 séances ; l'éventail du 5e au 95e centile
PROJECTION_HORIZON = 5
PROJECTION_PATHS = 500
LOW_PERCENTILE = 5
MEDIAN_PERCENTILE = 50
HIGH_PERCENTILE = 95
# Au moins 5 rendements (6 séances) pour calibrer un modèle ou entraîner l'agent
MIN_CLOSES = 6
ONE_SESSION = 1.0
BASIS_POINTS = Decimal(10_000)
TWO = Decimal(2)

# F-GAM-06 : les réglages des stratégies pour une partie de 20 à 60 séances (bornes respectées)
GAME_SETTINGS: dict[str, dict[str, float]] = {
    MOVING_AVERAGE_CROSSOVER: {"fast": 3, "slow": 8},
    RSI_REVERSAL: {"period": 5},
    MOMENTUM: {"period": 5},
    MEAN_REVERSION: {"period": 5},
}

# F-GAM-07 : l'agent (Q-learning tabulaire)
AGENT_EPISODES = 400
AGENT_TEST_EPISODES = 200
AGENT_EPISODE_SESSIONS = 10
LEARNING_RATE = 0.1
DISCOUNT = 0.95
EXPLORATION = 0.1
TREND_WINDOW = 3
STATE_COUNT = 8
CASH, INVESTED = 0, 1


class StrategyAction(StrEnum):
    BUY = "BUY"
    SELL = "SELL"
    HOLD = "HOLD"
    STAY_OUT = "STAY_OUT"
    WAIT = "WAIT"


@dataclass(frozen=True, slots=True)
class Projection:
    code: str
    label: str
    is_applicable: bool
    explanation: str
    low: float | None = None
    median: float | None = None
    high: float | None = None
    loss_probability: float | None = None


@dataclass(frozen=True, slots=True)
class StrategyAdvice:
    template_id: str
    name: str
    settings: str
    action: StrategyAction
    explanation: str


@dataclass(frozen=True, slots=True)
class AgentAdvice:
    is_applicable: bool
    explanation: str
    should_invest: bool | None = None
    value_invested: float | None = None
    value_in_cash: float | None = None
    agent_average_return: float | None = None
    reference_average_return: float | None = None


def revealed_closes(
    closes: Sequence[Mapping[str, Decimal]], step: int, asset: str
) -> list[Decimal]:
    """Les cours de clôture d'un actif jusqu'à la séance jouée comprise : rien d'après."""
    return [session[asset] for session in closes[: step + 1]]


def one_way_cost(spread_bps: Decimal, commission_bps: Decimal) -> float:
    """Le coût d'un achat ou d'une vente, en part du montant : la demi-fourchette et le courtage
    du modèle d'exécution (l'impact, qui dépend de la taille, n'est pas compté)."""
    return float((spread_bps / TWO + commission_bps) / BASIS_POINTS)


def project(closes: Sequence[Decimal], seed: int) -> list[Projection]:
    """F-GAM-05 : trois modèles calibrés sur les séances jouées, 500 chemins de 5 séances."""
    if len(closes) < MIN_CLOSES:
        missing = MIN_CLOSES - len(closes)
        sentence = f"Encore {missing} séance{'s' if missing > 1 else ''} à jouer pour calibrer."
        return [
            Projection("GBM", "Mouvement brownien géométrique", False, sentence),
            Projection("MERTON", "Merton, avec des sauts", False, sentence),
            Projection(
                "ORNSTEIN_UHLENBECK", "Ornstein-Uhlenbeck, retour à la moyenne", False, sentence
            ),
        ]
    prices = np.array([float(close) for close in closes])
    returns = np.diff(np.log(prices))
    gbm = calibrate_gbm(returns)
    merton = calibrate_merton(returns)
    last = float(prices[-1])
    projections = [
        _projected(
            "GBM",
            "Mouvement brownien géométrique",
            f"Dérive {_percent(gbm.drift, 2)} et volatilité {_percent(gbm.volatility, 2)} par "
            "séance, tirées des séances jouées.",
            gbm_path_step(gbm),
            last,
            seed,
        ),
        _projected(
            "MERTON",
            "Merton, avec des sauts",
            _merton_explanation(merton.volatility, merton.jump_intensity),
            merton_path_step(merton),
            last,
            seed,
        ),
    ]
    reversion = fit_mean_reversion(prices)
    if reversion is None:
        projections.append(
            Projection(
                "ORNSTEIN_UHLENBECK",
                "Ornstein-Uhlenbeck, retour à la moyenne",
                False,
                "Les cours joués ne reviennent pas vers une moyenne : le modèle ne s'applique pas.",
            )
        )
    else:
        speed, mean, volatility = reversion
        half_life = math.log(2) / speed
        projections.append(
            _projected(
                "ORNSTEIN_UHLENBECK",
                "Ornstein-Uhlenbeck, retour à la moyenne",
                f"Le cours revient vers {_decimal(mean, 2)} ; demi-vie de l'écart : "
                f"{_decimal(half_life, 1)} séances.",
                _mean_reversion_step(speed, mean, volatility),
                last,
                seed,
            )
        )
    return projections


def fit_mean_reversion(prices: np.ndarray) -> tuple[float, float, float] | None:
    """F-GAM-05 : régression X(t+1) = a + b·X(t) + e ; κ = -ln b, θ = a / (1 - b),
    sigma = s·√(2κ / (1 - b²)) ; aucun retour à la moyenne si b n'est pas entre 0 et 1."""
    before, after = prices[:-1], prices[1:]
    spread = float(np.var(before))
    if spread == 0:
        return None
    slope = float(np.cov(before, after, bias=True)[0, 1]) / spread
    if not 0 < slope < 1:
        return None
    intercept = float(np.mean(after)) - slope * float(np.mean(before))
    residuals = after - (intercept + slope * before)
    residual_spread = float(np.std(residuals, ddof=1))
    speed = -math.log(slope)
    volatility = residual_spread * math.sqrt(2 * speed / (1 - slope**2))
    return speed, intercept / (1 - slope), volatility


def strategy_advice(closes: Sequence[Decimal], quantity: Decimal) -> list[StrategyAdvice]:
    """F-GAM-06 : la décision de chaque stratégie à la dernière clôture jouée, avec le code même
    du backtest (`decide_at_close`), selon que le joueur détient l'actif ou non."""
    is_holding = quantity > 0
    advice: list[StrategyAdvice] = []
    for template_id, settings in GAME_SETTINGS.items():
        template = find_template(template_id)
        if template is None:
            continue
        rules = template.build(settings)
        described = " ; ".join(
            f"{parameter.label} : {settings[parameter.name]:g} {parameter.unit}"
            for parameter in template.parameters
            if parameter.name in settings
        )
        needed = int(max(settings.values())) + 1
        if len(closes) < needed:
            action, sentence = StrategyAction.WAIT, f"Il faut {needed} séances jouées pour décider."
        else:
            decision = decide_at_close(rules, list(closes), quantity, None, is_holding)
            action, sentence = _action_of(decision, is_holding)
        advice.append(StrategyAdvice(template_id, template.name, described, action, sentence))
    return advice


def train_agent(
    closes: Sequence[Decimal], is_invested: bool, cost: float, seed: int
) -> AgentAdvice:
    """F-GAM-07 : Q-learning sur 400 histoires synthétiques (GBM calibré sur les séances jouées),
    état (dernière séance en hausse ?, cours au-dessus de sa moyenne de 3 séances ?, investi ?),
    action (liquidités, investi), gain : rendement log de la séance si investi, moins le coût d'un
    changement. Puis 200 autres histoires pour le comparer à « rester investi »."""
    if len(closes) < MIN_CLOSES:
        return AgentAdvice(False, "L'agent attend quelques séances de plus pour s'entraîner.")
    prices = [float(close) for close in closes]
    calibration = calibrate_gbm(np.diff(np.log(np.array(prices))))
    step = gbm_path_step(calibration)
    random = np.random.default_rng(seed)
    values = np.zeros((STATE_COUNT, 2))
    start = prices[-TREND_WINDOW:]
    for _ in range(AGENT_EPISODES):
        path = _synthetic_path(start, step, random)
        position = CASH
        for index in range(TREND_WINDOW - 1, len(path) - 1):
            state = _state(path[: index + 1], position)
            if random.random() < EXPLORATION:
                action = int(random.integers(2))
            else:
                action = int(np.argmax(values[state]))
            reward = _reward(path[index], path[index + 1], position, action, cost)
            following = _state(path[: index + 2], action)
            target = reward + DISCOUNT * float(np.max(values[following]))
            values[state, action] += LEARNING_RATE * (target - values[state, action])
            position = action
    agent_returns, reference_returns = [], []
    for _ in range(AGENT_TEST_EPISODES):
        path = _synthetic_path(start, step, random)
        agent_returns.append(_played_return(path, values, is_invested, cost))
        reference_returns.append(_held_return(path, is_invested, cost))
    current = _state(prices, INVESTED if is_invested else CASH)
    should_invest = bool(values[current, INVESTED] > values[current, CASH])
    agent_average = float(np.mean(agent_returns))
    reference_average = float(np.mean(reference_returns))
    return AgentAdvice(
        is_applicable=True,
        explanation=(
            f"Sur {AGENT_TEST_EPISODES} histoires d'essai, l'agent fait en moyenne "
            f"{_signed(agent_average)} et « rester investi » {_signed(reference_average)}."
        ),
        should_invest=should_invest,
        value_invested=float(values[current, INVESTED]),
        value_in_cash=float(values[current, CASH]),
        agent_average_return=agent_average,
        reference_average_return=reference_average,
    )


def _projected(
    code: str, label: str, explanation: str, step: PriceStep, last: float, seed: int
) -> Projection:
    random = np.random.default_rng(seed)
    finals = np.empty(PROJECTION_PATHS)
    for path in range(PROJECTION_PATHS):
        price = last
        for _ in range(PROJECTION_HORIZON):
            price = step(price, random)
        finals[path] = price
    low, median, high = np.percentile(finals, [LOW_PERCENTILE, MEDIAN_PERCENTILE, HIGH_PERCENTILE])
    return Projection(
        code,
        label,
        True,
        explanation,
        low=float(low),
        median=float(median),
        high=float(high),
        loss_probability=float(np.mean(finals < last)),
    )


def _merton_explanation(volatility: float, jump_intensity: float) -> str:
    if jump_intensity == 0:
        return (
            "Aucune séance jouée n'est un saut (plus de 3 écarts-types) : Merton se confond ici "
            "avec le GBM."
        )
    return (
        f"Volatilité ordinaire {_percent(volatility, 2)} par séance ; "
        f"{_percent(jump_intensity, 0)} des séances jouées sont des sauts."
    )


def _mean_reversion_step(speed: float, mean: float, volatility: float) -> PriceStep:
    def step(price: float, random: np.random.Generator) -> float:
        shock = float(random.standard_normal())
        return ornstein_uhlenbeck_step(price, speed, mean, volatility, ONE_SESSION, shock)

    return step


def _action_of(
    decision: tuple[OrderSide, object] | None, is_holding: bool
) -> tuple[StrategyAction, str]:
    if decision is not None and decision[0] is OrderSide.BUY:
        return StrategyAction.BUY, "Ses conditions d'entrée sont réunies : elle achèterait."
    if decision is not None:
        return StrategyAction.SELL, "Ses conditions de sortie sont réunies : elle vendrait."
    if is_holding:
        return StrategyAction.HOLD, "Aucune condition de sortie : elle garderait la position."
    return StrategyAction.STAY_OUT, "Aucune condition d'entrée : elle resterait à l'écart."


def _synthetic_path(
    start: list[float], step: PriceStep, random: np.random.Generator
) -> list[float]:
    path = list(start)
    for _ in range(AGENT_EPISODE_SESSIONS):
        path.append(step(path[-1], random))
    return path


def _state(prices: Sequence[float], position: int) -> int:
    is_rising = prices[-1] > prices[-2]
    is_above_average = prices[-1] > sum(prices[-TREND_WINDOW:]) / TREND_WINDOW
    return int(is_rising) * 4 + int(is_above_average) * 2 + position


def _reward(price: float, following: float, position: int, action: int, cost: float) -> float:
    switching = cost if action != position else 0.0
    return action * math.log(following / price) - switching


def _played_return(path: list[float], values: np.ndarray, is_invested: bool, cost: float) -> float:
    position = INVESTED if is_invested else CASH
    growth = 1.0
    for index in range(TREND_WINDOW - 1, len(path) - 1):
        action = int(np.argmax(values[_state(path[: index + 1], position)]))
        if action != position:
            growth *= 1 - cost
        if action == INVESTED:
            growth *= path[index + 1] / path[index]
        position = action
    return growth - 1


def _held_return(path: list[float], is_invested: bool, cost: float) -> float:
    entry = 1.0 if is_invested else 1 - cost
    return entry * path[-1] / path[TREND_WINDOW - 1] - 1


def _percent(fraction: float, decimals: int) -> str:
    return f"{fraction * 100:.{decimals}f} %".replace(".", ",")


def _signed(fraction: float) -> str:
    """+2,4 % ; -3,1 % ; 0,0 % sans signe, comme à l'écran (CLAUDE.md §3)."""
    rounded = round(fraction * 100, 1)
    sign = "" if rounded == 0 else "+" if rounded > 0 else "-"
    return f"{sign}{abs(rounded):.1f} %".replace(".", ",")


def _decimal(value: float, decimals: int) -> str:
    return f"{value:.{decimals}f}".replace(".", ",")
