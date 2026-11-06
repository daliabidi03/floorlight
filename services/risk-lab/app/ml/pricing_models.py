"""Les modèles de tarification (ACT-01, ADR-038 D4) : GLM, Tweedie, gradient boosting.

Le jeu n'a pas de dates : l'évaluation se fait sur 20 % de contrats mis de côté, graine fixée. Une
version se refait à l'identique à partir de son algorithme, de ses variables et de sa graine.
"""

from collections.abc import Callable
from dataclasses import dataclass
from enum import StrEnum
from itertools import combinations
from typing import Protocol

import numpy as np
import pandas as pd
from lime.lime_tabular import LimeTabularExplainer
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import HistGradientBoostingRegressor
from sklearn.linear_model import GammaRegressor, PoissonRegressor, TweedieRegressor
from sklearn.metrics import mean_gamma_deviance, mean_poisson_deviance, mean_tweedie_deviance
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import (
    FunctionTransformer,
    KBinsDiscretizer,
    OneHotEncoder,
    StandardScaler,
)

from app.domain.pricing import FloatArray, LorenzCurve, lorenz_curve, relative_spread
from app.domain.stress_attribution import shapley_values

TEST_SHARE = 0.2
TWEEDIE_POWER = 1.9
LORENZ_POINTS = 21
REFITS = 6
SPREAD_CONTRACTS = 1_000
BACKGROUND_CONTRACTS = 48
GLOBAL_CONTRACTS = 24
LIME_SAMPLES = 800
AGE_BINS = 8
GLM_PENALTY = 1e-4
TWEEDIE_PENALTY = 1e-1
MAX_GLM_ITERATIONS = 500
MAX_TWEEDIE_ITERATIONS = 2_000


class Algorithm(StrEnum):
    GLM = "GLM"
    TWEEDIE = "TWEEDIE"
    GRADIENT_BOOSTING = "GRADIENT_BOOSTING"


ALGORITHM_LABELS = {
    Algorithm.GLM: "GLM : Poisson pour la fréquence, Gamma pour le coût",
    Algorithm.TWEEDIE: "GLM Tweedie sur la prime pure",
    Algorithm.GRADIENT_BOOSTING: "Gradient boosting : fréquence et coût",
}


class VariableKind(StrEnum):
    BINNED = "BINNED"
    NUMBER = "NUMBER"
    LOG_NUMBER = "LOG_NUMBER"
    CHOICE = "CHOICE"


@dataclass(frozen=True)
class Variable:
    label: str
    kind: VariableKind


VARIABLES = {
    "driver_age": Variable("Âge du conducteur", VariableKind.BINNED),
    "bonus_malus": Variable("Bonus-malus", VariableKind.NUMBER),
    "vehicle_age": Variable("Âge du véhicule", VariableKind.BINNED),
    "vehicle_power": Variable("Puissance du véhicule", VariableKind.NUMBER),
    "density": Variable("Densité de la commune", VariableKind.LOG_NUMBER),
    "area": Variable("Zone", VariableKind.CHOICE),
    "fuel": Variable("Carburant", VariableKind.CHOICE),
    "vehicle_brand": Variable("Marque du véhicule", VariableKind.CHOICE),
    "region": Variable("Région", VariableKind.CHOICE),
}


Predict = Callable[[pd.DataFrame], FloatArray]


class Regressor(Protocol):
    def predict(self, features: pd.DataFrame) -> FloatArray: ...


@dataclass(frozen=True)
class PricingMeasures:
    premium_deviance: float
    frequency_deviance: float | None
    cost_deviance: float | None
    gini: float
    predicted_to_observed: float
    lorenz: LorenzCurve


@dataclass(frozen=True)
class PricingModel:
    algorithm: Algorithm
    variables: tuple[str, ...]
    frequency: Regressor | None
    cost: Regressor | None
    premium: Regressor | None

    def predict_frequency(self, contracts: pd.DataFrame) -> FloatArray | None:
        return None if self.frequency is None else self.frequency.predict(contracts)

    def predict_cost(self, contracts: pd.DataFrame) -> FloatArray | None:
        return None if self.cost is None else self.cost.predict(contracts)

    def predict_premium(self, contracts: pd.DataFrame) -> FloatArray:
        """F-ACT-02 : fréquence fois coût moyen, ou prime pure directe pour Tweedie."""
        if self.premium is not None:
            return self.premium.predict(contracts)
        frequency = self.predict_frequency(contracts)
        cost = self.predict_cost(contracts)
        if frequency is None or cost is None:
            message = "un modèle sans prime ni fréquence"
            raise ValueError(message)
        return frequency * cost


def split_policies(policies: pd.DataFrame, seed: int) -> tuple[pd.DataFrame, pd.DataFrame]:
    """80 % pour apprendre, 20 % pour juger : pas de dates, donc pas de validation dans le temps."""
    shuffled = np.random.default_rng(seed).permutation(len(policies))
    cut = int(len(policies) * TEST_SHARE)
    return policies.iloc[shuffled[cut:]], policies.iloc[shuffled[:cut]]


def _encoder(variables: tuple[str, ...], seed: int, *, is_scaled: bool) -> ColumnTransformer:
    """Tranches pour les âges (leur effet n'est pas droit), une colonne par modalité."""
    steps: list[tuple[str, object, list[str]]] = []
    for name in variables:
        kind = VARIABLES[name].kind
        if kind is VariableKind.CHOICE:
            step: object = OneHotEncoder(handle_unknown="ignore", sparse_output=False)
        elif kind is VariableKind.BINNED and is_scaled:
            step = KBinsDiscretizer(
                n_bins=AGE_BINS,
                encode="onehot-dense",
                strategy="quantile",
                quantile_method="averaged_inverted_cdf",
                random_state=seed,
            )
        elif kind is VariableKind.LOG_NUMBER:
            log = FunctionTransformer(np.log, feature_names_out="one-to-one")
            step = Pipeline([("log", log), ("scale", StandardScaler())]) if is_scaled else log
        else:
            step = StandardScaler() if is_scaled else "passthrough"
        steps.append((name, step, [name]))
    return ColumnTransformer(steps, verbose_feature_names_out=False)


def encoder_with(
    variables: tuple[str, ...], seed: int, is_scaled: bool, extra: str
) -> ColumnTransformer:
    """Le même encodage, plus une variable propre au modèle (l'exposition, au logarithme)."""
    encoder = _encoder(variables, seed, is_scaled=is_scaled)
    log = FunctionTransformer(np.log, feature_names_out="one-to-one")
    encoder.transformers.append((extra, log, [extra]))
    return encoder


def _glm(variables: tuple[str, ...], estimator: object, seed: int) -> Pipeline:
    return Pipeline([("encode", _encoder(variables, seed, is_scaled=True)), ("model", estimator)])


def _boosted(variables: tuple[str, ...], loss: str, seed: int, *, is_cost: bool) -> Pipeline:
    """Le coût moyen a peu de lignes et une queue lourde : des arbres plus courts et prudents."""
    model = HistGradientBoostingRegressor(
        loss=loss,
        max_iter=60 if is_cost else 150,
        learning_rate=0.05 if is_cost else 0.08,
        max_depth=3 if is_cost else None,
        min_samples_leaf=50 if is_cost else 20,
        early_stopping=False,
        random_state=seed,
    )
    return Pipeline([("encode", _encoder(variables, seed, is_scaled=False)), ("model", model)])


def _claimed(policies: pd.DataFrame) -> pd.DataFrame:
    return policies[policies["claim_count"] > 0]


def _rate(policies: pd.DataFrame, column: str) -> pd.Series:
    return policies[column] / policies["exposure"]


def _mean_cost(claimed: pd.DataFrame) -> pd.Series:
    return claimed["claim_amount"] / claimed["claim_count"]


def fit_pricing(
    train: pd.DataFrame, algorithm: Algorithm, variables: tuple[str, ...], seed: int
) -> PricingModel:
    claimed = _claimed(train)
    if algorithm is Algorithm.TWEEDIE:
        tweedie = TweedieRegressor(
            power=TWEEDIE_POWER,
            alpha=TWEEDIE_PENALTY,
            link="log",
            max_iter=MAX_TWEEDIE_ITERATIONS,
            solver="newton-cholesky",
        )
        model = _glm(variables, tweedie, seed)
        model.fit(train, _rate(train, "claim_amount"), model__sample_weight=train["exposure"])
        return PricingModel(algorithm, variables, None, None, model)
    if algorithm is Algorithm.GLM:
        frequency = _glm(
            variables,
            PoissonRegressor(
                alpha=GLM_PENALTY, max_iter=MAX_GLM_ITERATIONS, solver="newton-cholesky"
            ),
            seed,
        )
        cost = _glm(
            variables,
            GammaRegressor(
                alpha=GLM_PENALTY, max_iter=MAX_GLM_ITERATIONS, solver="newton-cholesky"
            ),
            seed,
        )
    else:
        frequency = _boosted(variables, "poisson", seed, is_cost=False)
        cost = _boosted(variables, "gamma", seed, is_cost=True)
    frequency.fit(train, _rate(train, "claim_count"), model__sample_weight=train["exposure"])
    cost.fit(claimed, _mean_cost(claimed), model__sample_weight=claimed["claim_count"])
    return PricingModel(algorithm, variables, frequency, cost, None)


def measure(model: PricingModel, test: pd.DataFrame) -> PricingMeasures:
    """Les mesures sur les contrats mis de côté (déviances, Lorenz, Gini)."""
    premium = model.predict_premium(test)
    exposure = test["exposure"].to_numpy()
    claimed = _claimed(test)
    frequency = model.predict_frequency(test)
    cost = model.predict_cost(claimed)
    lorenz = lorenz_curve(test["claim_amount"].to_numpy(), premium, exposure, LORENZ_POINTS)
    return PricingMeasures(
        premium_deviance=float(
            mean_tweedie_deviance(
                _rate(test, "claim_amount"), premium, sample_weight=exposure, power=TWEEDIE_POWER
            )
        ),
        frequency_deviance=None
        if frequency is None
        else float(
            mean_poisson_deviance(_rate(test, "claim_count"), frequency, sample_weight=exposure)
        ),
        cost_deviance=None
        if cost is None
        else float(
            mean_gamma_deviance(_mean_cost(claimed), cost, sample_weight=claimed["claim_count"])
        ),
        gini=lorenz.gini(),
        predicted_to_observed=float((premium * exposure).sum() / test["claim_amount"].sum()),
        lorenz=lorenz,
    )


def reference_measures(train: pd.DataFrame, test: pd.DataFrame) -> PricingMeasures:
    """La référence : une seule prime pour tous, celle de la moyenne d'apprentissage."""
    exposure = test["exposure"].to_numpy()
    claimed = _claimed(test)
    train_claimed = _claimed(train)
    premium = np.full(len(test), train["claim_amount"].sum() / train["exposure"].sum())
    frequency = np.full(len(test), train["claim_count"].sum() / train["exposure"].sum())
    cost = np.full(
        len(claimed), train_claimed["claim_amount"].sum() / train_claimed["claim_count"].sum()
    )
    lorenz = lorenz_curve(test["claim_amount"].to_numpy(), premium, exposure, LORENZ_POINTS)
    return PricingMeasures(
        premium_deviance=float(
            mean_tweedie_deviance(
                _rate(test, "claim_amount"), premium, sample_weight=exposure, power=TWEEDIE_POWER
            )
        ),
        frequency_deviance=float(
            mean_poisson_deviance(_rate(test, "claim_count"), frequency, sample_weight=exposure)
        ),
        cost_deviance=float(
            mean_gamma_deviance(_mean_cost(claimed), cost, sample_weight=claimed["claim_count"])
        ),
        gini=0.0,
        predicted_to_observed=float((premium * exposure).sum() / test["claim_amount"].sum()),
        lorenz=LorenzCurve(lorenz.exposure_shares, lorenz.exposure_shares),
    )


def premium_spread(
    train: pd.DataFrame,
    test: pd.DataFrame,
    algorithm: Algorithm,
    variables: tuple[str, ...],
    seed: int,
) -> float:
    """F-ACT-06 : de combien le tarif bouge quand on réapprend sur un tirage avec remise."""
    contracts = test.iloc[: min(SPREAD_CONTRACTS, len(test))]
    predictions = []
    for index in range(REFITS):
        resampled = train.sample(len(train), replace=True, random_state=seed + index + 1)
        predictions.append(
            fit_pricing(resampled, algorithm, variables, seed).predict_premium(contracts)
        )
    return relative_spread(np.array(predictions))


def background_of(train: pd.DataFrame, seed: int) -> pd.DataFrame:
    """Le portefeuille de fond des explications : des contrats ordinaires, tirés une fois."""
    return train.sample(min(BACKGROUND_CONTRACTS, len(train)), random_state=seed)


def _coalitions(names: tuple[str, ...]) -> list[frozenset[str]]:
    return [
        frozenset(members)
        for size in range(len(names) + 1)
        for members in combinations(names, size)
    ]


def shapley_of_row(
    predict: Predict, names: tuple[str, ...], contract: pd.DataFrame, background: pd.DataFrame
) -> dict[str, float]:
    """F-ACT-07 : la valeur de Shapley exacte de chaque variable, dans l'unité de `predict`.

    Pour chaque combinaison de variables, le contrat garde ses valeurs sur ces variables et le
    reste vient du portefeuille de fond. Tout est prédit d'un coup : quelques centaines de
    combinaisons, une seule requête au modèle.
    """
    coalitions = _coalitions(names)
    frames = []
    for coalition in coalitions:
        frame = background.copy()
        for name in coalition:
            frame[name] = contract[name].iloc[0]
        frames.append(frame)
    predictions = predict(pd.concat(frames, ignore_index=True))
    means = predictions.reshape(len(coalitions), len(background)).mean(axis=1)
    worth = dict(zip(coalitions, means.tolist(), strict=True))
    return shapley_values(list(names), worth.__getitem__)


def explain_contract(
    model: PricingModel, contract: pd.DataFrame, background: pd.DataFrame
) -> dict[str, float]:
    """La part de chaque variable dans la prime, en euros."""
    return shapley_of_row(model.predict_premium, model.variables, contract, background)


def importance_of(
    predict: Predict, names: tuple[str, ...], contracts: pd.DataFrame, background: pd.DataFrame
) -> dict[str, float]:
    """L'importance d'une variable : la moyenne de |Shapley| sur des contrats tirés au hasard."""
    shares = [
        shapley_of_row(predict, names, contracts.iloc[[index]], background)
        for index in range(min(GLOBAL_CONTRACTS, len(contracts)))
    ]
    return {name: float(np.mean([abs(item[name]) for item in shares])) for name in names}


def global_importance(
    model: PricingModel, contracts: pd.DataFrame, background: pd.DataFrame
) -> dict[str, float]:
    return importance_of(model.predict_premium, model.variables, contracts, background)


def lime_check(
    model: PricingModel, contract: pd.DataFrame, background: pd.DataFrame, seed: int
) -> dict[str, float]:
    return lime_of_row(model.predict_premium, model.variables, contract, background, seed)


def lime_of_row(
    predict_rows: Predict,
    variables: tuple[str, ...],
    contract: pd.DataFrame,
    background: pd.DataFrame,
    seed: int,
) -> dict[str, float]:
    """LIME, en complément (XAI-INT) : un modèle linéaire local, sur les mêmes variables."""
    names = list(variables)
    choices = [
        index for index, name in enumerate(names) if VARIABLES[name].kind is VariableKind.CHOICE
    ]
    categories = {
        index: sorted({*background[names[index]].astype(str), str(contract[names[index]].iloc[0])})
        for index in choices
    }

    def encoded(rows: pd.DataFrame) -> FloatArray:
        table = rows[names].copy()
        for index, values in categories.items():
            table[names[index]] = table[names[index]].astype(str).map(values.index)
        codes: FloatArray = table.to_numpy(dtype=float)
        return codes

    def predict(rows: FloatArray) -> FloatArray:
        table = pd.DataFrame(rows, columns=names)
        for index, values in categories.items():
            table[names[index]] = [values[round(code)] for code in table[names[index]]]
        # LIME tire ses points autour de la moyenne : une densité ne peut pas être négative
        for name in names:
            if VARIABLES[name].kind is not VariableKind.CHOICE:
                table[name] = table[name].clip(background[name].min(), background[name].max())
        return predict_rows(table)

    explainer = LimeTabularExplainer(
        encoded(background),
        feature_names=names,
        categorical_features=choices,
        categorical_names=categories,
        mode="regression",
        random_state=seed,
        discretize_continuous=False,
    )
    result = explainer.explain_instance(
        encoded(contract)[0], predict, num_features=len(names), num_samples=LIME_SAMPLES
    )
    return {names[index]: float(weight) for index, weight in result.as_map()[1]}
