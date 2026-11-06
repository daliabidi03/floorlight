"""Sentiment de bout en bout : analyse en job, lecture par actif, thèmes (IA-SNT-01, IA-SNT-02)."""

from collections.abc import Callable
from datetime import timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine
from sqlalchemy import text as sql

from app.domain.sentiment import SentimentScores
from app.domain.training_data import NewsTitle, TrainingDataUnavailableError
from app.ml.model_store import MlflowModelStore
from app.services.sentiment_repository import SentimentRepository
from app.services.sentiment_scoring_service import (
    SENTIMENT_SCORING_KIND,
    SentimentScoringService,
)
from floorlight_jobs import JobRepository, JobStatus, JobWorker
from tests.integration.conftest import FIXED_NOW
from tests.integration.test_trend_integration import RecordedEvents

ADMIN_PERMISSIONS = ("ai:use", "ai_model:manage")
Authorization = Callable[..., dict[str, str]]


def title(number: int, text: str, language: str, days_ago: int, *symbols: str) -> NewsTitle:
    return NewsTitle(
        id=number,
        title=text,
        link=f"https://exemple.test/{number}",
        publisher="Essai",
        published_at=FIXED_NOW - timedelta(days=days_ago),
        language=language,
        symbols=symbols,
    )


TITLES = [
    title(1, "Coca-Cola profit jumps", "en", 2, "KO"),
    title(2, "Coca-Cola faces a lawsuit", "en", 2, "KO"),
    title(3, "Le bénéfice de Coca-Cola a augmenté fortement", "fr", 1, "KO"),
    title(4, "Inflation fears grow", "en", 1),
    title(5, "Inflation worries markets", "en", 2),
    title(6, "Inflation hits consumers", "en", 3),
    title(7, "Oil steady", "en", 20),
    title(8, "Un titre en espagnol ignoré", "es", 1),
]


class FakeTitles:
    def __init__(self, titles: list[NewsTitle]) -> None:
        self.titles = titles
        self.reads: list[int] = []

    def articles_after(self, after_id: int, limit: int) -> list[NewsTitle]:
        self.reads.append(after_id)
        return [item for item in self.titles if item.id > after_id][:limit]


class DownTitles:
    def articles_after(self, after_id: int, limit: int) -> list[NewsTitle]:
        raise TrainingDataUnavailableError("ConnectError")


class WordClassifier:
    """Un faux FinBERT : « profit » est positif, « lawsuit » négatif, le reste neutre."""

    def probabilities(self, texts: list[str]) -> list[SentimentScores]:
        scores = []
        for text in texts:
            if "profit" in text:
                scores.append(SentimentScores(0.8, 0.1, 0.1))
            elif "lawsuit" in text:
                scores.append(SentimentScores(0.1, 0.1, 0.8))
            else:
                scores.append(SentimentScores(0.1, 0.8, 0.1))
        return scores


def run_analysis(
    engine: Engine, store: MlflowModelStore, titles: FakeTitles | DownTitles
) -> JobStatus:
    jobs = JobRepository(engine)
    scoring = SentimentScoringService(
        engine,
        jobs,
        titles,
        store,
        SentimentRepository(engine),
        lambda: FIXED_NOW,
        english=WordClassifier(),
    )
    worker = JobWorker(
        jobs, RecordedEvents(), {SENTIMENT_SCORING_KIND: scoring.run}, lambda: FIXED_NOW
    )
    finished = worker.run_once()
    assert finished is not None
    return finished.status


def start(api: TestClient, authorization: Authorization) -> None:
    started = api.post(
        "/api/v1/ai/sentiment/analyses", headers=authorization(*ADMIN_PERMISSIONS, role="ADMIN")
    )
    assert started.status_code == 202, started.text


def test_titles_are_scored_by_language_then_read_by_day_and_by_theme(
    api: TestClient,
    authorization: Authorization,
    database_engine: Engine,
    model_store: MlflowModelStore,
) -> None:
    start(api, authorization)

    assert run_analysis(database_engine, model_store, FakeTitles(TITLES)) == JobStatus.SUCCEEDED

    body = api.get("/api/v1/ai/sentiment/instruments/KO", headers=authorization()).json()
    first_day = body["days"][0]
    assert (first_day["articles"], first_day["positive"], first_day["negative"]) == (2, 1, 1)
    assert body["days"][0]["score"] == pytest.approx(0.0)
    assert len(body["latest"]) == 3
    assert body["latest"][0]["language"] == "fr"
    assert "traduit de l'anglais vers le français" in body["credit"]

    themes = api.get("/api/v1/ai/sentiment/themes", headers=authorization()).json()
    inflation = next(theme for theme in themes["themes"] if theme["word"] == "inflation")
    assert inflation["recentArticles"] == 3
    assert themes["previousArticles"] == 1


def test_an_analysis_says_how_each_language_compares_and_resumes_where_it_stopped(
    api: TestClient,
    authorization: Authorization,
    database_engine: Engine,
    model_store: MlflowModelStore,
) -> None:
    titles = FakeTitles(TITLES)
    admin = authorization(*ADMIN_PERMISSIONS, role="ADMIN")
    start(api, authorization)
    assert run_analysis(database_engine, model_store, titles) == JobStatus.SUCCEEDED

    status = api.get("/api/v1/ai/sentiment/status", headers=admin).json()
    assert status["analysedArticles"] == 7
    scores = {item["language"]: item for item in status["latestRun"]["scores"]}
    assert scores["fr"]["accuracy"] > scores["fr"]["baselineAccuracy"]
    assert "traduit automatiquement" in scores["fr"]["note"]
    assert "optimiste" in scores["en"]["note"]

    start(api, authorization)
    assert run_analysis(database_engine, model_store, titles) == JobStatus.SUCCEEDED
    assert titles.reads[-1] >= 7
    # Rien n'est analysé deux fois ; le titre en espagnol reste de côté, faute de modèle
    assert api.get("/api/v1/ai/sentiment/status", headers=admin).json()["analysedArticles"] == 7


def test_the_whole_market_is_read_day_by_day(
    api: TestClient,
    authorization: Authorization,
    database_engine: Engine,
    model_store: MlflowModelStore,
) -> None:
    start(api, authorization)
    assert run_analysis(database_engine, model_store, FakeTitles(TITLES)) == JobStatus.SUCCEEDED

    body = api.get("/api/v1/ai/sentiment/market", headers=authorization()).json()

    # Tous les titres comptent, cités ou non par un actif ; le titre en espagnol reste de côté
    assert [day["articles"] for day in body["days"]] == [1, 1, 3, 2]
    assert body["days"][2]["score"] == pytest.approx(0.0)
    assert body["days"][2]["positive"] == 1
    assert body["days"][2]["rollingScore"] == pytest.approx(0.0)
    assert "usage non commercial" in body["credit"]
    assert "pas un conseil" in body["disclaimer"]


def test_unreachable_news_fails_with_an_explanation_and_no_data_is_empty(
    api: TestClient,
    authorization: Authorization,
    database_engine: Engine,
    model_store: MlflowModelStore,
) -> None:
    start(api, authorization)

    assert run_analysis(database_engine, model_store, DownTitles()) == JobStatus.FAILED

    empty = api.get("/api/v1/ai/sentiment/instruments/KO", headers=authorization()).json()
    assert empty["days"] == []
    assert empty["latest"] == []
    assert api.get("/api/v1/ai/sentiment/themes", headers=authorization()).json()["themes"] == []


def test_permissions_are_checked_by_the_service(
    api: TestClient, authorization: Authorization
) -> None:
    trader = authorization()
    reader = authorization("market:read")

    assert api.get("/api/v1/ai/sentiment/status", headers=trader).status_code == 403
    assert api.post("/api/v1/ai/sentiment/analyses", headers=trader).status_code == 403
    assert api.get("/api/v1/ai/sentiment/themes", headers=reader).status_code == 403


def test_starting_an_analysis_enters_the_audit_log(
    api: TestClient, authorization: Authorization, database_engine: Engine
) -> None:
    started = api.post(
        "/api/v1/ai/sentiment/analyses", headers=authorization(*ADMIN_PERMISSIONS, role="ADMIN")
    )

    assert started.status_code == 202
    with database_engine.connect() as connection:
        actions = connection.execute(sql("SELECT action, target_id FROM audit_outbox")).all()
    assert actions == [("AI_ANALYSIS_STARTED", started.json()["jobId"])]
