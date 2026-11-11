"""Le guide de la page « Modèles d'IA » (EXT-80) : il répond aux quatre questions et cite les
réglages que le code applique."""

from fastapi.testclient import TestClient

from app.ml.asset_score_models import MIN_TRAIN_DAYS, PURGE_DAYS
from app.ml.trend_evaluation import MIN_TRAIN_ROWS, REFIT_STEP
from app.services.models_guide import FAMILIES, QUESTIONS
from floorlight_auth.testing import TokenFactory

GUIDE_PATH = "/api/v1/ai/models-guide"


def _header(token_factory: TokenFactory, permission: str) -> dict[str, str]:
    token = token_factory.issue(
        sub="00000000-0000-0000-0000-000000000001",
        roles=["ADMIN"],
        permissions=[permission],
        accountType="CLIENT",
    )
    return {"Authorization": f"Bearer {token}"}


def test_the_page_says_why_when_what_for_and_how_models_are_chosen() -> None:
    questions = [item.question for item in QUESTIONS]

    assert [question.split()[0] for question in questions] == ["Pourquoi", "Quand", "À", "Comment"]
    assert "journal d'audit" in QUESTIONS[0].answer
    assert "ai-jobs" in QUESTIONS[2].answer


def test_each_family_quotes_its_validation_and_the_reference_to_beat() -> None:
    by_code = {family.code: family for family in FAMILIES}

    trend = by_code["TREND"]
    assert f"{MIN_TRAIN_ROWS} pour apprendre" in trend.validation
    assert f"toutes les {REFIT_STEP}" in trend.validation
    assert "Référence naïve" in trend.reference
    assert "Référence" not in trend.candidates
    assert f"{MIN_TRAIN_DAYS} séances" in by_code["ASSET_SCORE"].validation
    assert f"{PURGE_DAYS} séances écartées" in by_code["ASSET_SCORE"].validation
    assert "classe majoritaire" in by_code["SENTIMENT"].reference
    assert "achat-conservation" in by_code["AGENT"].reference
    for family in FAMILIES:
        answers = (family.candidates, family.validation, family.criterion, family.reference)
        assert all((*answers, family.activation))


def test_the_guide_is_served_to_the_model_administrator_only(
    client: TestClient, token_factory: TokenFactory
) -> None:
    response = client.get(GUIDE_PATH, headers=_header(token_factory, "ai_model:manage"))
    refused = client.get(GUIDE_PATH, headers=_header(token_factory, "ai:use"))

    assert response.status_code == 200
    assert [family["code"] for family in response.json()["families"]] == [
        "TREND",
        "ASSET_SCORE",
        "SENTIMENT",
        "AGENT",
    ]
    assert refused.status_code == 403
