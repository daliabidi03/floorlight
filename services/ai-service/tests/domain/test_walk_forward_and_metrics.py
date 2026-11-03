"""Walk-forward sans regard vers l'avenir (ADR-028 D4), mesures calculées à la main."""

import math

import numpy as np
import pytest

from app.domain.forecast_metrics import residual_interval, score
from app.domain.walk_forward import walk_forward_blocks


def test_each_block_trains_only_on_targets_known_before_it() -> None:
    blocks = walk_forward_blocks(rows=40, min_train=20, step=7, horizon=5)

    assert [(block.train_end, block.test_start, block.test_end) for block in blocks] == [
        (21, 25, 32),
        (28, 32, 39),
        (35, 39, 40),
    ]
    for block in blocks:
        # La dernière ligne d'entraînement a besoin de la clôture train_end - 1 + 5 ≤ test_start
        assert block.train_end - 1 + 5 <= block.test_start


def test_blocks_reject_meaningless_windows() -> None:
    with pytest.raises(ValueError, match="positifs"):
        walk_forward_blocks(rows=40, min_train=0, step=7, horizon=5)
    assert walk_forward_blocks(rows=24, min_train=20, step=7, horizon=5) == []


def test_interval_and_scores_by_hand() -> None:
    actual = np.array([0.02, -0.01, 0.00, 0.03])
    predicted = np.array([0.01, 0.01, 0.01, 0.01])
    # Erreurs : +0,01, -0,02, -0,01, +0,02 ; à 50 % : du 25e au 75e centile
    interval = residual_interval(actual, predicted, level=0.5)
    assert math.isclose(interval.lower, -0.0125)
    assert math.isclose(interval.upper, 0.0125)

    lower = predicted - 0.015
    upper = predicted + 0.015
    scores = score(actual, predicted, lower, upper)
    # MAE (0,01 + 0,02 + 0,01 + 0,02) / 4 = 0,015
    assert math.isclose(scores.mean_absolute_error, 0.015)
    # 3 mouvements non nuls : +, -, + contre + : 2 bonnes directions sur 3
    assert math.isclose(scores.direction_accuracy, 2 / 3)
    # Dans [p - 0,015 ; p + 0,015] : 0,02 (oui), -0,01 (non), 0,00 (oui), 0,03 (non)
    assert scores.interval_coverage == 0.5
    assert scores.predictions == 4
