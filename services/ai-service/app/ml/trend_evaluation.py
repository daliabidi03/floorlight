"""Évaluation walk-forward des modèles de tendance (ADR-028 D4).

Pour chaque bloc, chaque modèle est réentraîné sur les seules lignes dont la cible était connue,
puis prédit le bloc. L'intervalle d'une prédiction vient des seules erreurs des blocs précédents ;
les mesures portent sur les lignes qui en ont un, les mêmes pour tous les modèles.
"""

from collections.abc import Callable
from dataclasses import dataclass

import numpy as np
import numpy.typing as npt

from app.domain.forecast_metrics import ForecastScores, ResidualInterval, residual_interval, score
from app.domain.trend_features import HORIZON_SESSIONS, TrendDataset
from app.domain.walk_forward import WalkForwardBlock, walk_forward_blocks
from app.ml.trend_models import NAIVE, TrendModel

FloatArray = npt.NDArray[np.float64]

# Un an de séances avant la première prédiction ; réentraînement chaque trimestre
MIN_TRAIN_ROWS = 252
REFIT_STEP = 63
# Erreurs passées nécessaires pour tirer un intervalle
MIN_RESIDUALS = 30


@dataclass(frozen=True)
class ModelEvaluation:
    code: str
    scores: ForecastScores
    # Toutes les erreurs hors échantillon (réel - prédit), dans l'ordre du temps
    residuals: FloatArray

    def final_interval(self) -> ResidualInterval:
        return residual_interval(self.residuals, np.zeros_like(self.residuals))


@dataclass(frozen=True)
class TrendEvaluation:
    models: list[ModelEvaluation]
    first_test_day: str
    last_test_day: str

    def baseline(self) -> ModelEvaluation:
        return next(model for model in self.models if model.code == NAIVE)

    def chosen(self) -> ModelEvaluation:
        """Le modèle appris à la plus petite erreur moyenne hors échantillon (ADR-028 D4). La
        référence n'est jamais affichée comme prédiction : sans variable, elle ne s'explique pas
        (XAI-INT) ; elle reste la mesure à battre, montrée à côté."""
        learned = [model for model in self.models if model.code != NAIVE]
        return min(learned, key=lambda model: model.scores.mean_absolute_error)


# Appelé avant chaque réentraînement : (modèle, blocs faits, blocs en tout), tous modèles compris
BlockCallback = Callable[[str, int, int], None]


def _evaluate_one(
    model: TrendModel,
    dataset: TrendDataset,
    blocks: list[WalkForwardBlock],
    on_block: Callable[[int], None],
) -> tuple[FloatArray, FloatArray, FloatArray, FloatArray, FloatArray]:
    labelled = dataset.labelled_rows()
    actual: list[float] = []
    predicted: list[float] = []
    lower: list[float] = []
    upper: list[float] = []
    scored: list[bool] = []
    for position, block in enumerate(blocks):
        on_block(position)
        model.fit(dataset, labelled[: block.train_end])
        rows = labelled[block.test_start : block.test_end]
        predictions = model.predict(dataset, rows)
        residuals = np.asarray(actual, dtype=np.float64) - np.asarray(predicted, dtype=np.float64)
        has_interval = len(residuals) >= MIN_RESIDUALS
        interval = residual_interval(residuals, np.zeros_like(residuals)) if has_interval else None
        for row, prediction in zip(rows, predictions, strict=True):
            actual.append(float(dataset.targets[row]))
            predicted.append(float(prediction))
            lower.append(prediction + interval.lower if interval is not None else np.nan)
            upper.append(prediction + interval.upper if interval is not None else np.nan)
            scored.append(has_interval)
    return (
        np.asarray(actual, dtype=np.float64),
        np.asarray(predicted, dtype=np.float64),
        np.asarray(lower, dtype=np.float64),
        np.asarray(upper, dtype=np.float64),
        np.asarray(scored, dtype=np.bool_),
    )


def evaluate(
    dataset: TrendDataset,
    models: Callable[[], list[TrendModel]],
    min_train: int = MIN_TRAIN_ROWS,
    step: int = REFIT_STEP,
    on_block: BlockCallback | None = None,
) -> TrendEvaluation:
    """`on_block` donne la progression ; un calcul long doit donner signe de vie souvent."""
    labelled = dataset.labelled_rows()
    blocks = walk_forward_blocks(len(labelled), min_train, step, HORIZON_SESSIONS)
    if not blocks:
        raise ValueError("Historique trop court pour une validation walk-forward")
    evaluations = []
    candidates = models()
    total = len(candidates) * len(blocks)
    for index, model in enumerate(candidates):
        done_before = index * len(blocks)

        def report(position: int, code: str = model.code, offset: int = done_before) -> None:
            if on_block is not None:
                on_block(code, offset + position, total)

        actual, predicted, lower, upper, scored = _evaluate_one(model, dataset, blocks, report)
        if not scored.any():
            raise ValueError("Historique trop court pour mesurer un intervalle")
        evaluations.append(
            ModelEvaluation(
                code=model.code,
                scores=score(actual[scored], predicted[scored], lower[scored], upper[scored]),
                residuals=actual - predicted,
            )
        )
    first_row = labelled[blocks[0].test_start]
    last_row = labelled[blocks[-1].test_end - 1]
    return TrendEvaluation(evaluations, dataset.days[first_row], dataset.days[last_row])
