"""« Données IA » de bout en bout : lire chaque jeu, écarter le sentiment (ADM-04)."""

from collections.abc import Callable
from datetime import timedelta
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from app.domain.sentiment import AnalysedArticle, SentimentScores
from app.domain.trend_features import build_dataset
from app.services.ai_data_service import phrasebank_facts
from app.services.sentiment_repository import SentimentRepository
from tests.integration.conftest import FIXED_NOW, SYMBOL, FakeMarketHistory, business_days

Authorization = Callable[..., dict[str, str]]

ROUTE = "/api/v1/ai/datasets"
USAGE = f"{ROUTE}/news-sentiment/usage"
PERMISSION = "ai_data:manage"
EXCLUSION = {"isUsed": False, "reason": "Titres en cours de vérification"}


@pytest.fixture
def headers(clean_tables: None, authorization: Authorization) -> dict[str, str]:
    return authorization(PERMISSION, role="ADMIN")


def by_code(api: TestClient, headers: dict[str, str]) -> dict[str, dict[str, Any]]:
    response = api.get(ROUTE, headers=headers)
    assert response.status_code == 200
    return {dataset["code"]: dataset for dataset in response.json()}


def add_articles(engine: Engine) -> None:
    published = FIXED_NOW - timedelta(days=2)
    articles = [
        AnalysedArticle(
            article_id=index,
            title=f"Titre {index}",
            link=f"https://example.org/article-{index}",
            publisher=publisher,
            published_at=published,
            language="en",
            symbols=(SYMBOL,),
            scores=SentimentScores(0.8, 0.1, 0.1),
        )
        for index, publisher in enumerate(["Reuters", "Reuters", "Les Echos"], start=1)
    ]
    SentimentRepository(engine).save(articles, {"en": "FinBERT"}, FIXED_NOW)


def test_the_history_gives_its_sources_and_its_synthetic_sessions(
    api: TestClient, headers: dict[str, str]
) -> None:
    history = by_code(api, headers)["market-history"]

    assert (history["rows"], history["rowsUnit"]) == (2_500, "séances")
    assert history["firstDay"] == "2021-01-04"
    assert history["sources"][0]["name"] == "Yahoo Finance"
    assert history["state"] == "TO_CHECK"
    assert history["notes"] == [
        "500 séances sont synthétiques : chaque modèle les marque comme telles."
    ]
    assert "Agent de trading" in history["usedBy"]
    assert history["canBeExcluded"] is False


def test_a_silent_history_leaves_the_rest_of_the_screen_readable(
    api: TestClient, headers: dict[str, str], market_history: FakeMarketHistory
) -> None:
    market_history.is_coverage_down = True

    datasets = by_code(api, headers)

    assert datasets["market-history"]["state"] == "UNAVAILABLE"
    assert datasets["finbert"]["state"] == "READY"


def test_the_french_phrases_give_their_fingerprint_and_their_review(
    api: TestClient, headers: dict[str, str]
) -> None:
    phrases = by_code(api, headers)["phrasebank-fr"]

    assert (phrases["rows"], phrases["rowsUnit"]) == (4_836, "phrases")
    assert len(phrases["fingerprint"]) == 64
    assert phrases["state"] == "TO_CHECK"
    assert phrases["notes"] == phrasebank_facts().notes
    assert phrases["sources"][0]["licence"].startswith("CC BY-NC-SA 3.0")


def test_finbert_is_pinned_to_a_revision(api: TestClient, headers: dict[str, str]) -> None:
    finbert = by_code(api, headers)["finbert"]

    assert finbert["fingerprint"] == "0bc2ac10dda6929bcb1f77ccc43c7ec5c424f031"
    assert finbert["rows"] is None


def test_no_analysed_title_is_said_plainly(api: TestClient, headers: dict[str, str]) -> None:
    news = by_code(api, headers)["news-sentiment"]

    assert (news["state"], news["rows"]) == ("UNAVAILABLE", 0)


def test_the_news_are_counted_by_publisher(
    api: TestClient, headers: dict[str, str], database_engine: Engine
) -> None:
    add_articles(database_engine)

    news = by_code(api, headers)["news-sentiment"]

    assert (news["state"], news["rows"], news["rowsUnit"]) == ("READY", 3, "titres")
    assert [(item["name"], item["rows"]) for item in news["sources"]] == [
        ("Reuters", 2),
        ("Les Echos", 1),
    ]


def test_setting_the_sentiment_aside_is_audited_and_leaves_training_without_it(
    api: TestClient, headers: dict[str, str], database_engine: Engine
) -> None:
    repository = SentimentRepository(database_engine)
    days = business_days(FIXED_NOW.date(), 80)
    plain = build_dataset(days, [100.0 + index for index in range(80)], [1_000.0] * 80)

    response = api.put(USAGE, json=EXCLUSION, headers=headers)

    assert response.status_code == 200
    assert response.json()["state"] == "EXCLUDED"
    assert response.json()["exclusionReason"] == EXCLUSION["reason"]
    assert repository.is_used() is False
    assert repository.add_to(plain, SYMBOL) is plain
    with database_engine.connect() as connection:
        actions = connection.execute(text("SELECT action FROM audit_outbox")).scalars().all()
    assert actions == ["AI_DATASET_EXCLUDED"]


def test_the_sentiment_can_be_taken_back(
    api: TestClient, headers: dict[str, str], database_engine: Engine
) -> None:
    api.put(USAGE, json=EXCLUSION, headers=headers)

    response = api.put(
        USAGE, json={"isUsed": True, "reason": "Titres vérifiés et corrects"}, headers=headers
    )

    assert response.status_code == 200
    assert response.json()["exclusionReason"] is None
    assert SentimentRepository(database_engine).is_used() is True


@pytest.mark.parametrize("code", ["market-history", "phrasebank-fr", "finbert"])
def test_a_required_dataset_cannot_be_set_aside(
    api: TestClient, headers: dict[str, str], database_engine: Engine, code: str
) -> None:
    refused = api.put(f"{ROUTE}/{code}/usage", json=EXCLUSION, headers=headers)

    assert (refused.status_code, refused.json()["code"]) == (409, "DATASET_REQUIRED")
    with database_engine.connect() as connection:
        assert connection.execute(text("SELECT count(*) FROM dataset_settings")).scalar_one() == 0


def test_an_unknown_dataset_is_refused(api: TestClient, headers: dict[str, str]) -> None:
    refused = api.put(f"{ROUTE}/inconnu/usage", json=EXCLUSION, headers=headers)

    assert (refused.status_code, refused.json()["code"]) == (404, "DATASET_NOT_FOUND")


def test_a_decision_needs_a_reason(api: TestClient, headers: dict[str, str]) -> None:
    refused = api.put(USAGE, json={"isUsed": False, "reason": "non"}, headers=headers)

    assert refused.status_code == 400


def test_the_service_checks_the_permission(
    api: TestClient, clean_tables: None, authorization: Authorization
) -> None:
    client = authorization("ai:use")

    assert api.get(ROUTE, headers=client).status_code == 403
    assert api.put(USAGE, json=EXCLUSION, headers=client).status_code == 403
