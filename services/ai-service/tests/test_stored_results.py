"""Un résultat gardé reste lisible quand son contrat s'enrichit (règle d'or 17).

Les analyses sont figées en base, telles que montrées : un champ ajouté plus tard n'y est pas.
Relues avec un champ obligatoire de plus, elles répondraient 500 dans « Mes analyses ».
"""

from app.schemas.asset_scores import ScoreExplanationResponse
from app.schemas.market_signals import MarketAnomalyResponse
from app.schemas.trading_agent import OCCLUSION_METHOD, AgentRunResponse


def test_a_score_kept_before_lime_is_read_without_it() -> None:
    explanation = ScoreExplanationResponse.model_validate(
        {
            "outputLabel": "Volatilité",
            "baseValue": 0.2,
            "prediction": 0.25,
            "contributions": [],
            "globalImportance": [],
            "sentence": "La volatilité tire la prévision vers le haut.",
        }
    )

    assert explanation.lime_weights == []


def test_an_anomaly_kept_before_lime_is_read_without_it() -> None:
    anomaly = MarketAnomalyResponse.model_validate(
        {
            "day": "2026-08-03",
            "change": 0.03,
            "zScore": 3.2,
            "detectors": ["ZSCORE"],
            "forestScore": None,
            "baseValue": None,
            "contributions": [],
            "sentence": "Le rendement sort de 3 écarts types.",
        }
    )

    assert anomaly.lime_weights == []


def test_a_run_kept_before_shap_keeps_saying_how_it_was_explained() -> None:
    assert AgentRunResponse.model_fields["explanation_method"].default == OCCLUSION_METHOD
