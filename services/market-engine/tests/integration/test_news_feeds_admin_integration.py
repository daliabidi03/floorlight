"""Administration des flux d'actualités (ADM-02), sur une vraie base : règles, conflits, audit."""

from collections.abc import Callable, Iterator
from datetime import UTC, datetime
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from app.services.news_repository import NewsRepository
from floorlight_auth.testing import TokenFactory

AuthorizationHeader = Callable[..., dict[str, str]]
ROUTE = "/api/v1/market/news-feeds"
# Un flux qui n'est pas au catalogue (la création ne le lit pas encore)
IMF = {
    "code": "IMF_NEWS",
    "source": "ECB_RSS",
    "publisher": "Fonds monétaire international",
    "url": "https://www.imf.org/en/News/RSS?language=eng",
    "language": "en",
    "symbols": ["EURUSD"],
    "zones": ["EA", "US"],
    "theme": "ECONOMY",
}


@pytest.fixture
def admin(token_factory: TokenFactory) -> dict[str, str]:
    token = token_factory.issue(
        roles=["ADMIN"],
        permissions=["market_data:manage", "market:read"],
        accountType="COLLABORATOR",
    )
    return {"Authorization": f"Bearer {token}", "X-Correlation-Id": "flux-test-1"}


@pytest.fixture(autouse=True)
def original_feeds(database_engine: Engine) -> Iterator[None]:
    """Chaque test laisse les flux d'origine, sans article ni action d'audit en attente."""
    with database_engine.connect() as connection:
        feeds = connection.execute(text("SELECT * FROM news_feeds")).mappings().all()
    yield
    with database_engine.begin() as connection:
        connection.execute(text("DELETE FROM news_articles"))
        connection.execute(text("DELETE FROM audit_outbox"))
        connection.execute(text("DELETE FROM news_feeds WHERE code = 'IMF_NEWS'"))
        for feed in feeds:
            connection.execute(
                text(
                    """
                    UPDATE news_feeds
                    SET source = :source, publisher = :publisher, url = :url,
                        language = :language, symbols = :symbols, zones = :zones,
                        theme = :theme, is_active = :is_active, version = :version
                    WHERE code = :code
                    """
                ),
                dict(feed),
            )


def feed(body: dict[str, Any], code: str) -> dict[str, Any]:
    found: dict[str, Any] = next(item for item in body["feeds"] if item["code"] == code)
    return found


def outbox(engine: Engine) -> list[dict[str, Any]]:
    with engine.connect() as connection:
        rows = connection.execute(text("SELECT * FROM audit_outbox ORDER BY occurred_at"))
        return [dict(row) for row in rows.mappings()]


def editable(item: dict[str, Any], **changes: Any) -> dict[str, Any]:
    """Corps d'une modification : la définition lue, quelques champs changés, la version lue."""
    fields = ("source", "publisher", "url", "language", "symbols", "zones", "theme", "version")
    return {**{name: item[name] for name in fields}, **changes}


def test_every_feed_is_listed_with_its_state_and_the_sources_it_can_cite(
    api: TestClient, admin: dict[str, str]
) -> None:
    body = api.get(ROUTE, headers=admin).json()

    assert len(body["feeds"]) == 74
    ecb = feed(body, "ECB_PRESS")
    assert (ecb["publisher"], ecb["zones"], ecb["isActive"]) == (
        "Banque centrale européenne",
        ["EA"],
        True,
    )
    assert ecb["articleCount"] == 0
    assert ecb["theme"] == "CENTRAL_BANKS"
    assert feed(body, "AFRICAN_MANAGER_FR")["zones"] == ["TN"]
    # 12 éditeurs : Yahoo, 5 banques centrales, BBC, FT, BRI, AllAfrica, African Manager, BdC
    assert {source["code"] for source in body["sources"]} == {
        "YAHOO_FINANCE_RSS",
        "ECB_RSS",
        "FED_RSS",
        "BOE_RSS",
        "BOJ_RSS",
        "SNB_RSS",
        "BBC_RSS",
        "FT_RSS",
        "BIS_RSS",
        "ALLAFRICA_RSS",
        "AFRICAN_MANAGER_RSS",
        "BOC_RSS",
    }


def test_a_new_feed_is_saved_audited_and_read_at_the_next_collection(
    api: TestClient, admin: dict[str, str], database_engine: Engine
) -> None:
    response = api.post(ROUTE, json=IMF, headers=admin)

    assert response.status_code == 201
    created = response.json()
    assert (created["code"], created["version"], created["isActive"]) == ("IMF_NEWS", 1, True)
    assert created["zones"] == ["EA", "US"]
    [event] = outbox(database_engine)
    assert (event["action"], event["target_type"], event["target_id"]) == (
        "NEWS_FEED_CREATED",
        "NEWS_FEED",
        "IMF_NEWS",
    )
    assert event["details"] == {"publisher": IMF["publisher"], "url": IMF["url"]}
    assert "IMF_NEWS" in {item.code for item in NewsRepository(database_engine).active_feeds()}


@pytest.mark.parametrize(
    ("changes", "status", "code"),
    [
        ({"url": "http://www.imf.org/rss"}, 422, "FEED_ADDRESS_NOT_ALLOWED"),
        ({"url": "https://core-api/internal/v1/audit-events"}, 422, "FEED_ADDRESS_NOT_ALLOWED"),
        ({"source": "SIMULATED"}, 422, "SOURCE_NOT_RSS"),
        ({"symbols": ["ZZZ"]}, 422, "UNKNOWN_SYMBOL"),
        ({"code": "ECB_PRESS"}, 409, "NEWS_FEED_CODE_TAKEN"),
        ({"url": "https://www.ecb.europa.eu/rss/press.html"}, 409, "NEWS_FEED_URL_TAKEN"),
        ({"code": "bis"}, 400, "VALIDATION_FAILED"),
        ({"language": "it"}, 400, "VALIDATION_FAILED"),
        ({"zones": ["XX"]}, 400, "VALIDATION_FAILED"),
    ],
    ids=[
        "sans chiffrement",
        "service interne",
        "source qui n'est pas un flux",
        "instrument inconnu",
        "code déjà pris",
        "adresse déjà lue",
        "code mal écrit",
        "langue non prise en charge",
        "zone inconnue",
    ],
)
def test_a_feed_that_breaks_a_rule_is_refused_and_nothing_is_written(
    api: TestClient,
    admin: dict[str, str],
    database_engine: Engine,
    changes: dict[str, Any],
    status: int,
    code: str,
) -> None:
    response = api.post(ROUTE, json={**IMF, **changes}, headers=admin)

    assert response.status_code == status
    assert response.json()["code"] == code
    assert outbox(database_engine) == []
    assert len(api.get(ROUTE, headers=admin).json()["feeds"]) == 74


def test_a_feed_is_changed_with_each_change_audited(
    api: TestClient, admin: dict[str, str], database_engine: Engine
) -> None:
    ecb = feed(api.get(ROUTE, headers=admin).json(), "ECB_PRESS")

    response = api.put(
        f"{ROUTE}/ECB_PRESS",
        json=editable(ecb, publisher="BCE", symbols=["EURUSD"]),
        headers=admin,
    )

    assert response.status_code == 200
    assert (response.json()["publisher"], response.json()["version"]) == ("BCE", ecb["version"] + 1)
    [event] = outbox(database_engine)
    assert event["action"] == "NEWS_FEED_UPDATED"
    assert event["details"] == {
        "publisher": "Banque centrale européenne → BCE",
        "symbols": "— → EURUSD",
    }


def test_a_feed_changed_meanwhile_is_a_conflict_and_an_unknown_one_is_not_found(
    api: TestClient, admin: dict[str, str]
) -> None:
    ecb = feed(api.get(ROUTE, headers=admin).json(), "ECB_PRESS")
    api.put(f"{ROUTE}/ECB_PRESS", json=editable(ecb, publisher="BCE"), headers=admin)

    stale = api.put(f"{ROUTE}/ECB_PRESS", json=editable(ecb, publisher="ECB"), headers=admin)
    unknown = api.put(f"{ROUTE}/NOPE", json=editable(ecb), headers=admin)

    assert (stale.status_code, stale.json()["code"]) == (409, "NEWS_FEED_CHANGED")
    assert (unknown.status_code, unknown.json()["code"]) == (404, "NEWS_FEED_NOT_FOUND")


def test_an_archived_feed_is_neither_read_nor_shown_until_it_is_reactivated(
    api: TestClient,
    admin: dict[str, str],
    authorization: AuthorizationHeader,
    database_engine: Engine,
) -> None:
    with database_engine.begin() as connection:
        connection.execute(
            text(
                """
                INSERT INTO news_articles (link, title, published_at, feed_code, fetched_at)
                VALUES ('https://www.ecb.europa.eu/press/pr/1', 'Décision de politique monétaire',
                        :at, 'ECB_PRESS', :at)
                """
            ),
            {"at": datetime(2026, 10, 27, 13, 15, tzinfo=UTC)},
        )
    ecb = feed(api.get(ROUTE, headers=admin).json(), "ECB_PRESS")

    archived = api.put(
        f"{ROUTE}/ECB_PRESS/status",
        json={"isActive": False, "version": ecb["version"]},
        headers=admin,
    ).json()
    read_while_archived = {item.code for item in NewsRepository(database_engine).active_feeds()}
    hidden = api.get("/api/v1/market/news", headers=authorization()).json()["articles"]
    reactivated = api.put(
        f"{ROUTE}/ECB_PRESS/status",
        json={"isActive": True, "version": archived["version"]},
        headers=admin,
    ).json()
    shown = api.get("/api/v1/market/news", headers=authorization()).json()["articles"]

    assert (archived["isActive"], archived["articleCount"]) == (False, 1)
    assert "ECB_PRESS" not in read_while_archived
    assert hidden == []
    assert reactivated["isActive"] is True
    assert [article["title"] for article in shown] == ["Décision de politique monétaire"]
    assert [event["details"] for event in outbox(database_engine)] == [
        {"isActive": "actif → archivé"},
        {"isActive": "archivé → actif"},
    ]


def test_only_the_administrator_manages_the_feeds(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    assert api.get(ROUTE, headers=authorization()).status_code == 403
    assert api.post(ROUTE, json=IMF, headers=authorization()).status_code == 403
