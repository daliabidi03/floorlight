"""Le guide de l'IA des marchés (EXT-73) : il répond aux questions et suit les réglages du code."""

from fastapi.testclient import TestClient

from app.domain.market_signals import AGITATED_RATIO, TREND_WINDOW, ZSCORE_THRESHOLD, ZSCORE_WINDOW
from app.ml.anomaly_detection import TREES
from app.ml.trading_agent import TRAINING_STEPS, AgentAlgorithm
from app.ml.trend_models import EPOCHS, HIDDEN_SIZE, LABELS, SEQUENCE_LENGTH, XGB_TREES, all_models
from app.services.ai_guide import (
    AGENT_ALGORITHMS,
    AGENT_QUESTIONS,
    MODELS,
    QUESTIONS,
    SIGNALS,
    TREND_STEPS,
)
from floorlight_auth.testing import TokenFactory

GUIDE_PATH = "/api/v1/ai/guide"


def _header(token_factory: TokenFactory, permission: str) -> dict[str, str]:
    token = token_factory.issue(
        sub="00000000-0000-0000-0000-000000000001",
        roles=["TRADER"],
        permissions=[permission],
        accountType="CLIENT",
    )
    return {"Authorization": f"Bearer {token}"}


def test_the_five_models_are_those_the_training_compares() -> None:
    assert [model.code for model in MODELS] == [model.code for model in all_models(seed=1)]
    assert [model.label for model in MODELS] == [LABELS[model.code] for model in MODELS]
    for model in MODELS:
        assert all((model.family, model.built, model.trained, model.used, model.explained))


def test_each_model_quotes_the_settings_the_code_applies() -> None:
    by_code = {model.code: model for model in MODELS}

    assert f"{XGB_TREES} arbres" in by_code["XGBOOST"].built
    assert f"{HIDDEN_SIZE} unités" in by_code["LSTM"].built
    assert f"{SEQUENCE_LENGTH} séances" in by_code["LSTM"].built
    assert f"{EPOCHS} passages" in by_code["LSTM"].trained
    assert "ai-service" in QUESTIONS[0].answer
    assert len(TREND_STEPS) == 4


def test_each_signal_says_its_method_thresholds_and_standard() -> None:
    by_code = {signal.code: signal for signal in SIGNALS}

    regime = by_code["REGIME"]
    assert f"moyenne des {TREND_WINDOW} séances" in regime.method
    assert [item.value for item in regime.thresholds][-1] == AGITATED_RATIO
    z_score = by_code["Z_SCORE"]
    assert f"{ZSCORE_WINDOW} rendements" in z_score.method
    assert "0,27\u00a0%" in z_score.meaning and "une séance sur 370" in z_score.meaning
    assert ZSCORE_THRESHOLD in [item.value for item in z_score.thresholds]
    assert f"{TREES} arbres" in by_code["ISOLATION_FOREST"].method
    for signal in SIGNALS:
        assert all((signal.method, signal.meaning, signal.standard, signal.example))
        assert any(character.isdigit() for character in signal.example)


def test_the_guide_is_served_to_whoever_may_use_the_ai(
    client: TestClient, token_factory: TokenFactory
) -> None:
    response = client.get(GUIDE_PATH, headers=_header(token_factory, "ai:use"))
    refused = client.get(GUIDE_PATH, headers=_header(token_factory, "market:read"))

    assert response.status_code == 200
    body = response.json()
    assert [model["code"] for model in body["models"]][-1] == "LSTM"
    assert body["signals"][1]["glossaryCode"] == "z-score"
    assert body["signals"][1]["thresholds"][1] == {
        "label": "Signalée au-delà de",
        "value": ZSCORE_THRESHOLD,
        "unit": "STANDARD_DEVIATIONS",
    }
    assert body["trendSteps"][0]["title"] == "Les cotations et les variables"
    assert [item["code"] for item in body["agent"]["algorithms"]] == ["PPO", "DQN"]
    assert len(body["agent"]["questions"]) == 5 and len(body["agent"]["steps"]) == 5
    assert refused.status_code == 403


def test_the_agent_says_what_it_is_where_it_runs_and_what_it_learns_from() -> None:
    answers = " ".join(item.answer for item in AGENT_QUESTIONS)
    codes = [item.code for item in AGENT_ALGORITHMS]

    assert codes == [algorithm.value for algorithm in AgentAlgorithm]
    assert "ai-service" in answers and "ai-jobs" in answers and "MLflow" in answers
    assert "1\u202f260 séances" in answers and "252 dernières jamais vues" in answers
    assert f"{TRAINING_STEPS:,}".replace(",", "\u202f") in AGENT_ALGORITHMS[0].settings
