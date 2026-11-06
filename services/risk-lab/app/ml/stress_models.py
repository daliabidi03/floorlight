"""Comparer des familles de modèles sur une vraie crise (ST-MDL-07, ADR-037 D7, F-ST-15).

Chaque modèle apprend sur les banques américaines jusqu'en 2006, et prédit 2007 à 2010, qu'il n'a
jamais vues : le test porte sur une crise, pas sur une année moyenne. Les variables d'une banque
sont celles de l'année d'avant, la macroéconomie celle de l'année prédite : c'est ce qu'un
scénario donne, et rien de l'année prédite ne fuit par la banque.
"""

from collections.abc import Callable
from dataclasses import dataclass
from typing import Any, Protocol

import numpy as np
import numpy.typing as npt
import pandas as pd
import shap
from sklearn.ensemble import RandomForestRegressor
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.neural_network import MLPRegressor
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

FloatArray = npt.NDArray[np.float64]

LAST_TRAINING_YEAR = 2006
LAST_TEST_YEAR = 2010
FEATURES = (
    "gdp_gap",
    "unemployment_change",
    "rate_change",
    "equity_return",
    "npl_before",
    "roa_before",
    "capital_before",
)
FEATURE_LABELS = {
    "gdp_gap": "la croissance du PIB",
    "unemployment_change": "la variation du chômage",
    "rate_change": "la variation des taux",
    "equity_return": "les marchés financiers",
    "npl_before": "les créances classées de l'année d'avant",
    "roa_before": "le ROA de l'année d'avant",
    "capital_before": "le ratio de fonds propres de l'année d'avant",
}
TARGETS = {
    "npl_change": "Variation des créances classées",
    "roa_change": "Variation du ROA",
}
NAIVE = "NAIVE"
LINEAR = "LINEAR"
RANDOM_FOREST = "RANDOM_FOREST"
NEURAL_NETWORK = "NEURAL_NETWORK"
FAMILY_LABELS = {
    NAIVE: "Référence : rien ne change",
    LINEAR: "Régression linéaire",
    RANDOM_FOREST: "Forêt aléatoire",
    NEURAL_NETWORK: "Réseau de neurones",
}
FOREST_TREES = 150
FOREST_DEPTH = 8
FOREST_LEAF = 5
NETWORK_LAYERS = (32, 16)
NETWORK_ITERATIONS = 400
IMPORTANCE_ROWS = 300


class Regressor(Protocol):
    def fit(self, features: Any, target: Any) -> Any: ...

    def predict(self, features: Any) -> FloatArray: ...


@dataclass(frozen=True)
class ModelScores:
    family: str
    label: str
    rmse: float
    mae: float
    r2: float


@dataclass(frozen=True)
class FactorImportance:
    feature: str
    label: str
    importance: float


@dataclass(frozen=True)
class TargetComparison:
    target: str
    label: str
    scores: list[ModelScores]
    best_family: str
    beats_reference: bool
    # Sur le meilleur modèle à arbres : la moyenne des |SHAP|
    importance: list[FactorImportance]


@dataclass(frozen=True)
class SplitDataset:
    train: pd.DataFrame
    test: pd.DataFrame


def build_dataset(panel: pd.DataFrame, macro: pd.DataFrame) -> pd.DataFrame:
    """Une ligne par banque et par année, avec l'année d'avant de cette même banque."""
    table = panel.sort_values(["cert", "year"]).copy()
    grouped = table.groupby("cert")
    table["previous_year"] = grouped["year"].shift(1)
    table["npl_before"] = grouped["npl_percent"].shift(1)
    table["roa_before"] = grouped["roa_percent"].shift(1)
    table["capital_before"] = grouped["capital_percent"].shift(1)
    table = table[table["previous_year"] == table["year"] - 1].copy()
    table["npl_change"] = table["npl_percent"] - table["npl_before"]
    table["roa_change"] = table["roa_percent"] - table["roa_before"]
    moves = pd.DataFrame(
        {
            "gdp_gap": macro["gdp_growth"] - macro["gdp_growth"].mean(),
            "unemployment_change": macro["unemployment"].diff(),
            "rate_change": macro["short_rate"].diff(),
            "equity_return": macro["equity_return"],
        }
    )
    return table.join(moves, on="year").dropna(subset=[*FEATURES, *TARGETS])


def split_on_crisis(dataset: pd.DataFrame) -> SplitDataset:
    return SplitDataset(
        train=dataset[dataset["year"] <= LAST_TRAINING_YEAR],
        test=dataset[dataset["year"].between(LAST_TRAINING_YEAR + 1, LAST_TEST_YEAR)],
    )


class _Naive:
    """La référence : l'indicateur de l'an dernier reste, la variation vaut zéro."""

    def fit(self, features: Any, target: Any) -> _Naive:
        return self

    def predict(self, features: Any) -> FloatArray:
        return np.zeros(len(features), dtype=np.float64)


def families(seed: int) -> dict[str, Regressor]:
    return {
        NAIVE: _Naive(),
        LINEAR: make_pipeline(StandardScaler(), LinearRegression()),
        RANDOM_FOREST: RandomForestRegressor(
            n_estimators=FOREST_TREES,
            max_depth=FOREST_DEPTH,
            min_samples_leaf=FOREST_LEAF,
            random_state=seed,
            n_jobs=1,
        ),
        NEURAL_NETWORK: make_pipeline(
            StandardScaler(),
            MLPRegressor(
                hidden_layer_sizes=NETWORK_LAYERS,
                max_iter=NETWORK_ITERATIONS,
                early_stopping=True,
                random_state=seed,
            ),
        ),
    }


def _scores(family: str, actual: FloatArray, predicted: FloatArray) -> ModelScores:
    return ModelScores(
        family=family,
        label=FAMILY_LABELS[family],
        rmse=float(np.sqrt(mean_squared_error(actual, predicted))),
        mae=float(mean_absolute_error(actual, predicted)),
        r2=float(r2_score(actual, predicted)),
    )


def _importance(model: RandomForestRegressor, rows: FloatArray) -> list[FactorImportance]:
    explainer = shap.TreeExplainer(model)
    values = np.abs(np.asarray(explainer.shap_values(rows), dtype=np.float64)).mean(axis=0)
    ordered = sorted(zip(FEATURES, values, strict=True), key=lambda item: -item[1])
    return [FactorImportance(name, FEATURE_LABELS[name], float(value)) for name, value in ordered]


def compare_target(split: SplitDataset, target: str, seed: int) -> TargetComparison:
    train_features = split.train[list(FEATURES)].to_numpy()
    test_features = split.test[list(FEATURES)].to_numpy()
    train_target = split.train[target].to_numpy()
    actual = split.test[target].to_numpy()
    scores: list[ModelScores] = []
    forest: RandomForestRegressor | None = None
    for family, model in families(seed).items():
        model.fit(train_features, train_target)
        scores.append(_scores(family, actual, model.predict(test_features)))
        if isinstance(model, RandomForestRegressor):
            forest = model
    if forest is None:
        raise ValueError("La forêt aléatoire manque à la comparaison")
    reference = next(item for item in scores if item.family == NAIVE)
    best = min(scores, key=lambda item: item.rmse)
    return TargetComparison(
        target=target,
        label=TARGETS[target],
        scores=sorted(scores, key=lambda item: item.rmse),
        best_family=best.family,
        beats_reference=best.rmse < reference.rmse,
        importance=_importance(forest, test_features[:IMPORTANCE_ROWS]),
    )


def compare_models(
    dataset: pd.DataFrame, seed: int, on_progress: Callable[[str], None] = lambda _label: None
) -> tuple[SplitDataset, list[TargetComparison]]:
    split = split_on_crisis(dataset)
    comparisons = []
    for target, label in TARGETS.items():
        on_progress(label)
        comparisons.append(compare_target(split, target, seed))
    return split, comparisons
