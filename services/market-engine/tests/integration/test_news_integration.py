"""Fil d'actualités sur une vraie base : collecte (faux serveur HTTP), sélection par instrument."""

from collections.abc import Callable, Iterator
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path

import httpx2
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from app.services.news_collector import NewsCollectionReport, collect_news

AuthorizationHeader = Callable[..., dict[str, str]]
FIXTURES = Path(__file__).parents[1] / "fixtures" / "news"
ROUTE = "/api/v1/market/news"
COLLECTED_AT = datetime(2026, 10, 28, 3, 0, tzinfo=UTC)
FEED_FILES = {
    "https://www.ecb.europa.eu/rss/press.html": "ecb.xml",
    "https://www.federalreserve.gov/feeds/press_all.xml": "fed.xml",
    "https://www.snb.ch/public/en/rss/news": "snb.xml",
    "https://feeds.finance.yahoo.com/rss/2.0/headline?s=KO&region=US&lang=en-US": "yahoo-KO.xml",
    # Le même article dans le flux de JPMorgan : ses étiquettes s'ajoutent, sans doublon
    "https://feeds.finance.yahoo.com/rss/2.0/headline?s=JPM&region=US&lang=en-US": "yahoo-KO.xml",
}


def serve_feeds(requests: list[str]) -> httpx2.Client:
    """Les extraits réels pour 5 flux ; tous les autres répondent 404 (flux en panne)."""

    def handler(request: httpx2.Request) -> httpx2.Response:
        url = str(request.url)
        requests.append(url)
        name = FEED_FILES.get(url)
        if name is None:
            return httpx2.Response(404, content=b"introuvable")
        return httpx2.Response(200, content=(FIXTURES / name).read_bytes())

    return httpx2.Client(transport=httpx2.MockTransport(handler))


@dataclass(frozen=True)
class Collection:
    report: NewsCollectionReport
    requests: list[str]


@pytest.fixture
def collected(database_engine: Engine) -> Iterator[Collection]:
    """Une collecte complète ; la base est remise en état après le test."""
    requests: list[str] = []
    with serve_feeds(requests) as client:
        report = collect_news(database_engine, client, COLLECTED_AT, pause=lambda _: None)
    yield Collection(report, requests)
    with database_engine.begin() as connection:
        connection.execute(text("DELETE FROM news_articles"))
        connection.execute(text("UPDATE news_feeds SET last_fetched_at = NULL, last_error = NULL"))
        connection.execute(text("UPDATE data_sources SET retrieved_at = NULL WHERE kind = 'RSS'"))


def test_every_active_feed_is_read_and_a_broken_one_does_not_stop_the_others(
    collected: Collection, database_engine: Engine
) -> None:
    # 5 banques centrales + 16 instruments avec un symbole Yahoo
    assert len(collected.requests) == 21
    assert collected.report.articles == {
        "ECB_PRESS": 2,
        "FED_PRESS": 2,
        "SNB_NEWS": 2,
        "YAHOO_JPM": 3,
        "YAHOO_KO": 3,
    }
    assert len(collected.report.failures) == 16
    with database_engine.connect() as connection:
        errors: dict[str, str | None] = {
            row.code: row.last_error
            for row in connection.execute(text("SELECT code, last_error FROM news_feeds"))
        }
    assert errors["ECB_PRESS"] is None
    assert "404" in str(errors["BOE_NEWS"])


@pytest.mark.usefixtures("collected")
def test_an_article_shared_by_two_feeds_is_kept_once_with_both_symbols(
    database_engine: Engine,
) -> None:
    with database_engine.connect() as connection:
        rows = connection.execute(
            text("SELECT symbols FROM news_articles WHERE link LIKE 'https://finance.yahoo.com%'")
        ).all()

    assert [row.symbols for row in rows] == [["JPM", "KO"]] * 3


@pytest.mark.usefixtures("collected")
def test_the_latest_headlines_come_with_their_publisher_and_sources(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    body = api.get(ROUTE, headers=authorization()).json()

    assert len(body["articles"]) == 9
    dates = [article["publishedAt"] for article in body["articles"]]
    assert dates == sorted(dates, reverse=True)
    first = body["articles"][0]
    assert first["title"] == "Coca-Cola CEO: 'We have the momentum' amid North America dip"
    assert first["publisher"] == "Yahoo Finance"
    assert first["language"] == "en"
    assert set(first) == {
        "title",
        "link",
        "publishedAt",
        "publisher",
        "source",
        "language",
        "symbols",
        "zones",
    }
    sources = {source["code"]: source for source in body["sources"]}
    assert set(sources) == {"YAHOO_FINANCE_RSS", "ECB_RSS", "FED_RSS", "SNB_RSS"}
    assert sources["ECB_RSS"]["retrievedAt"] == "2026-10-28T03:00:00Z"
    assert body["lastCollectedAt"] == "2026-10-28T03:00:00Z"


@pytest.mark.usefixtures("collected")
def test_an_equity_gets_the_headlines_of_its_own_feed(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    body = api.get(ROUTE, params={"symbol": "KO", "limit": 50}, headers=authorization()).json()

    assert len(body["articles"]) == 3
    assert {article["publisher"] for article in body["articles"]} == {"Yahoo Finance"}


@pytest.mark.usefixtures("collected")
def test_a_currency_pair_gets_the_news_of_both_central_banks(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    body = api.get(ROUTE, params={"symbol": "EURUSD"}, headers=authorization()).json()

    assert {article["publisher"] for article in body["articles"]} == {
        "Banque centrale européenne",
        "Réserve fédérale",
    }


@pytest.mark.usefixtures("collected")
def test_a_bond_gets_the_news_of_the_central_bank_of_its_currency(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    body = api.get(ROUTE, params={"symbol": "UST-2035"}, headers=authorization()).json()

    assert {article["zones"][0] for article in body["articles"]} == {"US"}
    assert len(body["articles"]) == 2


def test_without_any_collection_the_feed_is_empty(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    body = api.get(ROUTE, headers=authorization()).json()

    assert body["articles"] == []
    assert body["lastCollectedAt"] is None


def test_an_unknown_or_malformed_symbol_is_refused(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    assert api.get(ROUTE, params={"symbol": "ZZZ"}, headers=authorization()).status_code == 404
    malformed = api.get(ROUTE, params={"symbol": "ko;"}, headers=authorization())
    assert (malformed.status_code, malformed.json()["code"]) == (400, "VALIDATION_FAILED")
    assert api.get(ROUTE, params={"limit": 0}, headers=authorization()).status_code == 400


def test_reading_the_news_requires_the_market_permission(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    assert api.get(ROUTE, headers=authorization("portfolio:manage")).status_code == 403
