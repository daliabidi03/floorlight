"""Exemples calculés à la main des fiches F-AI-04 et F-AI-05 (docs/formules.md)."""

import math

import numpy as np

from app.domain.explanation_text import explanation_sentence
from app.domain.trend_features import build_dataset
from app.ml.trend_explanations import explain
from app.ml.trend_models import ArimaReturns

SESSIONS = 80
LAST_RETURN = 0.0104


def test_arima_forecast_and_its_exact_explanation_by_hand() -> None:
    # Clôtures plates puis une dernière séance à +1,04 % (rendement logarithmique)
    closes = [70.85 / math.exp(LAST_RETURN)] * (SESSIONS - 1) + [70.85]
    data = build_dataset(
        [f"jour-{index:03d}" for index in range(SESSIONS)], closes, [1_000.0] * SESSIONS
    )
    model = ArimaReturns()
    model.mean, model.phi = 0.0004, 0.1
    last_row = len(data.days) - 1

    forecast = float(model.predict(data, np.array([last_row]))[0])

    # 5 * 0,0004 + (0,0104 - 0,0004) * (0,1 + 0,01 + 0,001 + 0,0001 + 0,00001)
    assert math.isclose(forecast, 0.002 + 0.01 * 0.11111, rel_tol=1e-9)
    assert round(math.expm1(forecast), 4) == 0.0031
    assert round(70.85 * math.exp(forecast), 2) == 71.07
    explanation = explain(model, data, last_row, data.labelled_rows(), seed=1)
    contributions = {item.feature: item.contribution for item in explanation.contributions}
    assert math.isclose(explanation.base_value, 0.002, rel_tol=1e-9)
    assert math.isclose(contributions["rendement_1j"], 0.0011111, rel_tol=1e-9)
    assert all(value == 0 for name, value in contributions.items() if name != "rendement_1j")
    # LIME, en complément, retrouve la seule variable que lit l'ARIMA
    strongest = max(explanation.lime_weights, key=lambda name: abs(explanation.lime_weights[name]))
    assert strongest == "rendement_1j"
    assert explanation_sentence(contributions) == (
        "Le rendement de la dernière séance tire la prévision vers le haut."
    )
