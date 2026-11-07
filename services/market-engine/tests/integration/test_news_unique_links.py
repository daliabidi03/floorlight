"""Un article n'existe qu'une fois par page (EXT-18, migration 0044)."""

import os
from datetime import UTC, datetime

import pytest
from alembic import command
from alembic.config import Config
from sqlalchemy import Engine, text
from sqlalchemy.exc import IntegrityError

from app.core.config import get_settings

FEED = "BOJ_NEWS"
AT = datetime(2026, 11, 6, 7, tzinfo=UTC)
INSERT = text(
    """
    INSERT INTO news_articles (link, title, published_at, feed_code, symbols, zones, fetched_at)
    VALUES (:link, 'Un communiqué', :at, :feed, :symbols, :zones, :at)
    """
)


def _insert(engine: Engine, link: str, symbols: list[str], zones: list[str]) -> None:
    with engine.begin() as connection:
        connection.execute(
            INSERT, {"link": link, "at": AT, "feed": FEED, "symbols": symbols, "zones": zones}
        )


def _migrate(database_url: str, step: str) -> None:
    os.environ["DATABASE_URL"] = database_url
    get_settings.cache_clear()
    config = Config("alembic.ini")
    if step == "head":
        command.upgrade(config, "head")
    else:
        command.downgrade(config, step)
    get_settings.cache_clear()


def test_a_page_stays_unique_whichever_the_scheme(database_engine: Engine) -> None:
    link = "www.boj.or.jp/en/about/release_2026/unique.htm"
    _insert(database_engine, f"https://{link}", [], ["JP"])
    with pytest.raises(IntegrityError, match="news_articles_one_per_page"):
        _insert(database_engine, f"http://{link}", [], ["JP"])


def test_the_migration_keeps_the_https_twin_with_what_both_knew(
    database_engine: Engine, database_url: str
) -> None:
    _migrate(database_url, "0043")
    try:
        link = "www.boj.or.jp/en/about/release_2026/twin.htm"
        lone = "http://www.boj.or.jp/en/about/release_2026/lone.htm"
        _insert(database_engine, f"http://{link}", ["JPY"], ["JP"])
        _insert(database_engine, f"https://{link}", ["USDJPY"], ["JP", "US"])
        _insert(database_engine, lone, [], ["JP"])
    finally:
        _migrate(database_url, "head")
    with database_engine.connect() as connection:
        rows = connection.execute(
            text(
                """
                SELECT link, symbols, zones FROM news_articles
                WHERE link LIKE '%/twin.htm' OR link LIKE '%/lone.htm' ORDER BY link
                """
            )
        ).all()
    assert [tuple(row) for row in rows] == [
        (lone, [], ["JP"]),
        (f"https://{link}", ["JPY", "USDJPY"], ["JP", "US"]),
    ]
