"""Les titres lus par ai-service (IA-SNT-01) : reprise par identifiant, langue du flux, jeton."""

from collections.abc import Iterator
from datetime import UTC, datetime

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from app.core.config import Settings
from app.main import create_app

SERVICE_TOKEN = "jeton-de-service-des-tests"  # noqa: S105 : jeton jetable des tests
HEADERS = {"Authorization": f"Bearer {SERVICE_TOKEN}"}
ROUTE = "/internal/v1/news/articles"
FEED = "ESSAI_SENTIMENT"
PUBLISHED = datetime(2026, 10, 27, 9, 0, tzinfo=UTC)


@pytest.fixture
def internal_api(service_settings: Settings) -> Iterator[TestClient]:
    settings = service_settings.model_copy(update={"internal_api_token": SERVICE_TOKEN})
    with TestClient(create_app(settings)) as client:
        yield client


@pytest.fixture
def articles(database_engine: Engine) -> Iterator[list[int]]:
    with database_engine.begin() as connection:
        source = connection.execute(text("SELECT code FROM data_sources LIMIT 1")).scalar_one()
        connection.execute(
            text(
                """
                INSERT INTO news_feeds (code, source, publisher, url, language, symbols, zones,
                                        theme, is_active)
                VALUES (:code, :source, 'Essai', 'https://exemple.test/flux', 'fr', '{KO}', '{}',
                        'MARKETS', true)
                """
            ),
            {"code": FEED, "source": source},
        )
        ids = [
            connection.execute(
                text(
                    """
                    INSERT INTO news_articles (link, title, published_at, feed_code, symbols,
                                               fetched_at)
                    VALUES (:link, :title, :published, :feed, '{KO}', :published)
                    RETURNING id
                    """
                ),
                {
                    "link": f"https://exemple.test/{number}",
                    "title": f"Titre {number}",
                    "published": PUBLISHED,
                    "feed": FEED,
                },
            ).scalar_one()
            for number in range(3)
        ]
    yield ids
    with database_engine.begin() as connection:
        connection.execute(text("DELETE FROM news_feeds WHERE code = :code"), {"code": FEED})


def test_articles_resume_after_the_last_one_read(
    internal_api: TestClient, articles: list[int]
) -> None:
    before = articles[0] - 1

    first = internal_api.get(ROUTE, params={"afterId": before, "limit": 2}, headers=HEADERS)
    second = internal_api.get(
        ROUTE, params={"afterId": first.json()[-1]["id"], "limit": 2}, headers=HEADERS
    )

    assert first.status_code == 200, first.text
    assert [item["id"] for item in first.json()] == articles[:2]
    assert [item["id"] for item in second.json()] == articles[2:]
    assert first.json()[0] == {
        "id": articles[0],
        "title": "Titre 0",
        "link": "https://exemple.test/0",
        "publisher": "Essai",
        "publishedAt": "2026-10-27T09:00:00Z",
        "language": "fr",
        "symbols": ["KO"],
    }


def test_the_route_needs_the_service_token(internal_api: TestClient) -> None:
    assert internal_api.get(ROUTE).status_code == 401
