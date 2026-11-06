"""La survenance d'un sinistre (ACT-03, ADR-038 D6) : classification et calibration.

Un contrat suivi six mois a moins de chances d'être sinistré qu'un contrat suivi un an :
l'exposition entre donc dans le modèle, et la probabilité affichée vaut pour une année entière.
"""

from dataclasses import dataclass
from enum import StrEnum

import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import log_loss, roc_auc_score
from sklearn.pipeline import Pipeline

from app.domain.calibration import CalibrationCurve, brier_score, calibration_curve
from app.domain.pricing import FloatArray, relative_spread
from app.ml.pricing_models import REFITS, SPREAD_CONTRACTS, encoder_with

CALIBRATION_BINS = 10
LOGISTIC_ITERATIONS = 1_000
EXPOSURE = "exposure"


class ClaimAlgorithm(StrEnum):
    LOGISTIC = "LOGISTIC"
    GRADIENT_BOOSTING = "GRADIENT_BOOSTING"


CLAIM_ALGORITHM_LABELS = {
    ClaimAlgorithm.LOGISTIC: "Régression logistique",
    ClaimAlgorithm.GRADIENT_BOOSTING: "Gradient boosting",
}


@dataclass(frozen=True)
class ClaimMeasures:
    auc: float
    brier: float
    log_loss: float
    claim_rate: float
    calibration: CalibrationCurve


@dataclass(frozen=True)
class ClaimModel:
    algorithm: ClaimAlgorithm
    variables: tuple[str, ...]
    pipeline: Pipeline

    def predict_probability(self, contracts: pd.DataFrame) -> FloatArray:
        """À l'exposition de chaque contrat : pour juger le modèle sur ce qui s'est passé."""
        probabilities: FloatArray = self.pipeline.predict_proba(contracts)[:, 1]
        return probabilities

    def predict_annual(self, contracts: pd.DataFrame) -> FloatArray:
        """Pour une année entière : ce que l'écran affiche."""
        return self.predict_probability(contracts.assign(**{EXPOSURE: 1.0}))


def has_claim(policies: pd.DataFrame) -> FloatArray:
    observed: FloatArray = (policies["claim_count"] > 0).to_numpy(dtype=float)
    return observed


def fit_claim_model(
    train: pd.DataFrame, algorithm: ClaimAlgorithm, variables: tuple[str, ...], seed: int
) -> ClaimModel:
    is_scaled = algorithm is ClaimAlgorithm.LOGISTIC
    estimator = (
        LogisticRegression(max_iter=LOGISTIC_ITERATIONS)
        if is_scaled
        else HistGradientBoostingClassifier(
            max_iter=120, learning_rate=0.08, early_stopping=False, random_state=seed
        )
    )
    pipeline = Pipeline(
        [("encode", encoder_with(variables, seed, is_scaled, EXPOSURE)), ("model", estimator)]
    )
    pipeline.fit(train, has_claim(train))
    return ClaimModel(algorithm, variables, pipeline)


def measure_claims(model: ClaimModel, test: pd.DataFrame) -> ClaimMeasures:
    observed = has_claim(test)
    probabilities = model.predict_probability(test)
    return ClaimMeasures(
        auc=float(roc_auc_score(observed, probabilities)),
        brier=brier_score(observed, probabilities),
        log_loss=float(log_loss(observed, probabilities)),
        claim_rate=float(observed.mean()),
        calibration=calibration_curve(observed, probabilities, CALIBRATION_BINS),
    )


def reference_claims(train: pd.DataFrame, test: pd.DataFrame) -> ClaimMeasures:
    """La référence : la même probabilité pour tous, le taux observé à l'apprentissage."""
    observed = has_claim(test)
    rate = float(has_claim(train).mean())
    probabilities = np.full(len(test), rate)
    return ClaimMeasures(
        auc=0.5,
        brier=brier_score(observed, probabilities),
        log_loss=float(log_loss(observed, probabilities)),
        claim_rate=rate,
        calibration=calibration_curve(observed, probabilities, CALIBRATION_BINS),
    )


def probability_spread(
    train: pd.DataFrame,
    test: pd.DataFrame,
    algorithm: ClaimAlgorithm,
    variables: tuple[str, ...],
    seed: int,
) -> float:
    """F-ACT-06 appliquée à la probabilité : réapprendre et mesurer l'écart."""
    contracts = test.iloc[: min(SPREAD_CONTRACTS, len(test))]
    predictions = []
    for index in range(REFITS):
        resampled = train.sample(len(train), replace=True, random_state=seed + index + 1)
        predictions.append(
            fit_claim_model(resampled, algorithm, variables, seed).predict_annual(contracts)
        )
    return relative_spread(np.array(predictions))
