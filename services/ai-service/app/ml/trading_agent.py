"""Entraîner l'agent et lire ses décisions (IA-AGT-01, IA-AGT-04, ADR-028 D13).

PPO et DQN apprennent sur les séances anciennes ; leurs décisions sont lues sur les séances
suivantes, qu'ils n'ont jamais vues. Moyennes et écarts-types viennent des seules séances
d'entraînement : rien de la période de test ne fuit dans les variables.
"""

from collections.abc import Callable
from dataclasses import dataclass
from enum import StrEnum

import numpy as np
import numpy.typing as npt
import shap
import torch
from lime.lime_tabular import LimeTabularExplainer
from stable_baselines3 import DQN, PPO
from stable_baselines3.common.base_class import BaseAlgorithm
from stable_baselines3.common.callbacks import BaseCallback
from stable_baselines3.common.utils import set_random_seed
from torch.distributions import Categorical

from app.domain.trading_agent import AgentAction, Contribution
from app.ml.trading_environment import AgentMarket, TradingEnvironment
from app.ml.trend_explanations import BACKGROUND_ROWS, KERNEL_SAMPLES, LIME_SAMPLES

FloatArray = npt.NDArray[np.float64]

# Assez pour apprendre sur un processeur en moins d'une minute ; le nombre est dans MLflow
TRAINING_STEPS = 40_000
HIDDEN_LAYERS = [32, 32]
PPO_ROLLOUT_STEPS = 256
BATCH_SIZE = 64
DQN_BUFFER = 20_000
DQN_WARM_UP_STEPS = 500
PROGRESS_REPORTS = 10
# Les valeurs Q se comptent en rendements quotidiens : 1 % d'écart entre deux actions est net
Q_VALUE_SCALE = 0.01


class AgentAlgorithm(StrEnum):
    PPO = "PPO"
    DQN = "DQN"


@dataclass(frozen=True)
class SplitMarket:
    train: AgentMarket
    test: AgentMarket
    feature_means: FloatArray
    feature_deviations: FloatArray


def split_market(
    closes: FloatArray, raw_features: FloatArray, cost_ratios: FloatArray, test_sessions: int
) -> SplitMarket:
    """Les dernières séances pour le test ; la mise à l'échelle n'apprend que sur les premières."""
    first_test = len(closes) - test_sessions
    means = raw_features[:first_test].mean(axis=0)
    deviations = raw_features[:first_test].std(axis=0)
    deviations = np.where(deviations > 0, deviations, 1.0)
    scaled = (raw_features - means) / deviations
    return SplitMarket(
        train=AgentMarket(closes[:first_test], scaled[:first_test], cost_ratios[:first_test]),
        test=AgentMarket(closes[first_test:], scaled[first_test:], cost_ratios[first_test:]),
        feature_means=means,
        feature_deviations=deviations,
    )


class _ProgressCallback(BaseCallback):
    """Dit où en est l'apprentissage, dix fois par entraînement."""

    def __init__(self, steps: int, on_progress: Callable[[float], None]) -> None:
        super().__init__()
        self.interval = max(steps // PROGRESS_REPORTS, 1)
        self.steps = steps
        self.on_progress = on_progress

    def _on_step(self) -> bool:
        if self.num_timesteps % self.interval == 0:
            self.on_progress(self.num_timesteps / self.steps)
        return True


def train_model(
    algorithm: AgentAlgorithm,
    market: AgentMarket,
    seed: int,
    steps: int = TRAINING_STEPS,
    on_progress: Callable[[float], None] = lambda _done: None,
) -> BaseAlgorithm:
    """Même graine, mêmes séances : mêmes décisions (ADR-028 D7)."""
    set_random_seed(seed)
    torch.set_num_threads(1)
    environment = TradingEnvironment(market)
    policy_kwargs = {"net_arch": HIDDEN_LAYERS}
    model: BaseAlgorithm
    if algorithm is AgentAlgorithm.PPO:
        model = PPO(
            "MlpPolicy",
            environment,
            n_steps=PPO_ROLLOUT_STEPS,
            batch_size=BATCH_SIZE,
            ent_coef=0.01,
            policy_kwargs=policy_kwargs,
            seed=seed,
            device="cpu",
        )
    else:
        model = DQN(
            "MlpPolicy",
            environment,
            buffer_size=DQN_BUFFER,
            learning_starts=DQN_WARM_UP_STEPS,
            batch_size=BATCH_SIZE,
            exploration_fraction=0.3,
            policy_kwargs=policy_kwargs,
            seed=seed,
            device="cpu",
        )
    model.learn(total_timesteps=steps, callback=_ProgressCallback(steps, on_progress))
    return model


def _as_array(probabilities: torch.Tensor) -> FloatArray:
    return np.asarray(probabilities.cpu().numpy(), dtype=np.float64)


def action_probabilities(model: BaseAlgorithm, observations: npt.NDArray[np.float32]) -> FloatArray:
    """La confiance dans chaque action : la politique de PPO ; pour DQN, un softmax de ses valeurs
    Q, à l'échelle d'un rendement quotidien (F-AI-19)."""
    tensor, _ = model.policy.obs_to_tensor(observations)
    with torch.no_grad():
        if isinstance(model, DQN):
            return _as_array(torch.softmax(model.q_net(tensor) / Q_VALUE_SCALE, dim=1))
        if not isinstance(model, PPO):
            raise TypeError(f"Algorithme inconnu : {type(model).__name__}")
        distribution = model.policy.get_distribution(tensor).distribution
        if not isinstance(distribution, Categorical):
            raise TypeError("PPO décide ici entre trois actions : loi catégorielle attendue")
        return _as_array(distribution.probs)


def _confidence_of(
    model: BaseAlgorithm, action: AgentAction, is_invested: bool
) -> Callable[[FloatArray], FloatArray]:
    """La confiance dans une action quand seules les variables changent : la position reste."""

    def confidence(features: FloatArray) -> FloatArray:
        positions = np.full((len(features), 1), float(is_invested))
        observations = np.hstack([features, positions]).astype(np.float32)
        return action_probabilities(model, observations)[:, int(action)]

    return confidence


class DecisionExplainer:
    """SHAP sur la confiance dans l'action retenue (F-AI-19) ; LIME en contrôle.

    Le fond et les plages de LIME viennent des seules séances d'entraînement.
    """

    def __init__(
        self,
        model: BaseAlgorithm,
        train_features: FloatArray,
        feature_names: tuple[str, ...],
        seed: int,
    ) -> None:
        generator = np.random.default_rng(seed)
        size = min(BACKGROUND_ROWS, len(train_features))
        chosen = np.sort(generator.choice(len(train_features), size=size, replace=False))
        self.model = model
        self.background = train_features[chosen]
        self.feature_names = feature_names
        self.seed = seed
        self.lime = LimeTabularExplainer(
            train_features,
            feature_names=list(feature_names),
            mode="regression",
            random_state=seed,
            discretize_continuous=False,
        )

    def shap_values(
        self, features: FloatArray, action: AgentAction, is_invested: bool
    ) -> tuple[float, FloatArray]:
        """La valeur de base et l'effet de chaque variable : leur somme donne la confiance."""
        kernel = shap.KernelExplainer(
            _confidence_of(self.model, action, is_invested), self.background, seed=self.seed
        )
        values = kernel.shap_values(features[np.newaxis, :], nsamples=KERNEL_SAMPLES, silent=True)
        return (
            float(np.asarray(kernel.expected_value).ravel()[0]),
            np.asarray(values, dtype=np.float64)[0],
        )

    def lime_weights(
        self, features: FloatArray, action: AgentAction, is_invested: bool
    ) -> dict[str, float]:
        result = self.lime.explain_instance(
            features,
            _confidence_of(self.model, action, is_invested),
            num_features=len(self.feature_names),
            num_samples=LIME_SAMPLES,
        )
        return {self.feature_names[index]: float(weight) for index, weight in result.as_map()[1]}


@dataclass(frozen=True)
class AgentChoice:
    """Une décision lue à la clôture d'une séance de test."""

    action: AgentAction
    is_invested: bool
    confidence: float
    base_confidence: float
    contributions: list[Contribution]
    lime_weights: dict[str, float]


def read_decisions(
    model: BaseAlgorithm,
    market: AgentMarket,
    feature_names: tuple[str, ...],
    raw_features: FloatArray,
    train_features: FloatArray,
    seed: int,
) -> list[AgentChoice]:
    """Rejoue la période de test séance par séance, sans jamais lire la séance suivante.

    LIME ne contrôle que les changements de position et la dernière séance : le journal s'ouvre sur
    elles, et les 252 séances demanderaient trop de calcul pour un simple contrôle.
    """
    explainer = DecisionExplainer(model, train_features, feature_names, seed)
    choices: list[AgentChoice] = []
    is_invested = False
    last_session = len(market.closes) - 1
    for today in range(len(market.closes)):
        observation = market.observation(today, is_invested)
        probabilities = action_probabilities(model, observation[np.newaxis, :])[0]
        action = AgentAction(int(probabilities.argmax()))
        was_invested = is_invested
        if action is AgentAction.BUY:
            is_invested = True
        elif action is AgentAction.SELL:
            is_invested = False
        features = market.features[today]
        base_confidence, effects = explainer.shap_values(features, action, was_invested)
        contributions = [
            Contribution(name, float(raw_features[today, column]), float(effects[column]))
            for column, name in enumerate(feature_names)
        ]
        is_checked = is_invested != was_invested or today == last_session
        choices.append(
            AgentChoice(
                action=action,
                is_invested=is_invested,
                confidence=float(probabilities[int(action)]),
                base_confidence=base_confidence,
                contributions=contributions,
                lime_weights=(
                    explainer.lime_weights(features, action, was_invested) if is_checked else {}
                ),
            )
        )
    return choices
