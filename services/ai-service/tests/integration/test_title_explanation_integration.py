"""« Pourquoi ce score ? » de bout en bout : le job, le résultat gardé, les refus (XAI-00)."""

from collections.abc import Callable
from datetime import timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine

from app.domain.sentiment import AnalysedArticle, SentimentScores
from app.services.sentiment_repository import SentimentRepository
from app.services.title_explanation_repository import TitleExplanationRepository
from app.services.title_explanation_service import (
    TITLE_EXPLANATION_KIND,
    TitleExplanationService,
)
from floorlight_jobs import JobRepository, JobStatus, JobWorker
from tests.integration.conftest import FIXED_NOW, SYMBOL
from tests.integration.test_trend_integration import RecordedEvents
from tests.ml.test_sentiment_explanations import LexiconClassifier

Authorization = Callable[..., dict[str, str]]

ARTICLE_ID = 41
ROUTE = f"/api/v1/ai/sentiment/articles/{ARTICLE_ID}"


@pytest.fixture
def one_article(clean_tables: None, database_engine: Engine) -> None:
    article = AnalysedArticle(
        article_id=ARTICLE_ID,
        title="Profits fall today",
        link="https://example.org/article",
        publisher="Reuters",
        published_at=FIXED_NOW - timedelta(days=1),
        language="en",
        symbols=(SYMBOL,),
        scores=SentimentScores(0.5, 0.3, 0.2),
    )
    SentimentRepository(database_engine).save([article], {"en": "FinBERT"}, FIXED_NOW)


def run_job(engine: Engine) -> None:
    jobs = JobRepository(engine)
    service = TitleExplanationService(
        jobs,
        SentimentRepository(engine),
        TitleExplanationRepository(engine),
        lambda: FIXED_NOW,
        english=LexiconClassifier(),
    )
    worker = JobWorker(
        jobs, RecordedEvents(), {TITLE_EXPLANATION_KIND: service.run}, lambda: FIXED_NOW
    )
    finished = worker.run_once()
    assert finished is not None
    assert finished.status is JobStatus.SUCCEEDED


def test_a_title_is_explained_once_then_read_again(
    api: TestClient,
    one_article: None,
    database_engine: Engine,
    authorization: Authorization,
) -> None:
    before = api.get(f"{ROUTE}/explanation", headers=authorization())
    assert (before.status_code, before.json()["explanation"]) == (200, None)

    started = api.post(f"{ROUTE}/explanations", headers=authorization())
    run_job(database_engine)
    body = api.get(f"{ROUTE}/explanation", headers=authorization()).json()["explanation"]

    assert started.status_code == 202
    assert body["sentence"] == (
        "« profits » tire le score vers le positif ; « fall » le tire vers le négatif."
    )
    assert body["baseScore"] + sum(word["contribution"] for word in body["words"]) == (
        pytest.approx(body["score"])
    )
    assert body["importantWords"][0]["word"] == "profits"
    assert {item["position"] for item in body["limeWeights"]} == {0, 1, 2}


def test_an_unknown_title_is_refused(
    api: TestClient, clean_tables: None, authorization: Authorization
) -> None:
    route = "/api/v1/ai/sentiment/articles/999"

    started = api.post(f"{route}/explanations", headers=authorization())
    read = api.get(f"{route}/explanation", headers=authorization())

    assert (started.status_code, started.json()["code"]) == (404, "ARTICLE_NOT_FOUND")
    assert (read.status_code, read.json()["code"]) == (404, "ARTICLE_NOT_FOUND")


def test_the_service_checks_the_permission(
    api: TestClient, one_article: None, authorization: Authorization
) -> None:
    refused = api.post(f"{ROUTE}/explanations", headers=authorization("market:read"))

    assert refused.status_code == 403
