"""Anomalies par Isolation Forest, en fenêtre glissante (IA-PRD-03, ADR-028 D8, F-AI-08).

La forêt est réentraînée au début de chaque trimestre sur les seules séances déjà passées, puis
juge les séances du trimestre : une anomalie d'hier ne dépend jamais de ce qui a suivi (test dédié).
Chaque anomalie vient avec son explication SHAP : une contribution négative raccourcit le chemin
d'isolement, donc pousse la séance vers l'anomalie.
"""

from dataclasses import dataclass

import numpy as np
import shap
from sklearn.ensemble import IsolationForest

from app.domain.trend_features import FEATURE_NAMES, TrendDataset
from app.domain.walk_forward import walk_forward_blocks
from app.ml.trend_explanations import FeatureContribution

TREES = 100
# Part des séances que la forêt tient pour anormales sur son entraînement
EXPECTED_SHARE = 0.01
# Une année pour apprendre ce qui est normal, puis un nouvel entraînement par trimestre
MIN_TRAIN_ROWS = 252
RETRAIN_STEP = 63
# Une séance est connue le soir même : la ligne d'avant suffit, pas de purge d'horizon
NEXT_ROW = 1


@dataclass(frozen=True)
class ForestAnomaly:
    row: int
    day: str
    # Écart à la frontière apprise : plus il est grand, plus la séance est isolée
    score: float
    base_value: float
    contributions: list[FeatureContribution]


@dataclass(frozen=True)
class ForestDetection:
    anomalies: list[ForestAnomaly]
    tested_rows: list[int]


def _explained(
    forest: IsolationForest, dataset: TrendDataset, rows: list[int], scores: list[float]
) -> list[ForestAnomaly]:
    explainer = shap.TreeExplainer(forest)
    values = np.asarray(explainer.shap_values(dataset.features[rows]), dtype=np.float64)
    base_value = float(np.ravel(explainer.expected_value)[0])
    return [
        ForestAnomaly(
            row=row,
            day=dataset.days[row],
            score=score,
            base_value=base_value,
            contributions=[
                FeatureContribution(
                    feature=name,
                    value=float(dataset.features[row, column]),
                    contribution=float(values[index, column]),
                )
                for column, name in enumerate(FEATURE_NAMES)
            ],
        )
        for index, (row, score) in enumerate(zip(rows, scores, strict=True))
    ]


def detect_anomalies(dataset: TrendDataset, seed: int) -> ForestDetection:
    """Les séances jugées anormales par la forêt entraînée sur leur seul passé."""
    anomalies: list[ForestAnomaly] = []
    tested: list[int] = []
    blocks = walk_forward_blocks(len(dataset.days), MIN_TRAIN_ROWS, RETRAIN_STEP, NEXT_ROW)
    for block in blocks:
        forest = IsolationForest(
            n_estimators=TREES, contamination=EXPECTED_SHARE, random_state=seed
        ).fit(dataset.features[: block.train_end])
        rows = list(range(block.test_start, block.test_end))
        tested.extend(rows)
        distances = -forest.decision_function(dataset.features[rows])
        flagged = [
            (row, float(distance))
            for row, distance in zip(rows, distances, strict=True)
            if distance > 0
        ]
        if flagged:
            anomalies.extend(
                _explained(
                    forest,
                    dataset,
                    [row for row, _ in flagged],
                    [distance for _, distance in flagged],
                )
            )
    return ForestDetection(anomalies, tested)
