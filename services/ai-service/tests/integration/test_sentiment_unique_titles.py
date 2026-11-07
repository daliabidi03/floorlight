"""Un titre n'est analysé qu'une fois par page (EXT-18, migration 0012)."""

import json
import os
import uuid
from datetime import UTC, datetime

from alembic import command
from alembic.config import Config
from sqlalchemy import Engine, text

from app.core.config import get_settings
from app.domain.sentiment import AnalysedArticle, SentimentScores
from app.services.sentiment_repository import SentimentRepository

AT = datetime(2026, 11, 6, 7, tzinfo=UTC)
MODEL = "finbert-test"
SCORES = SentimentScores(0.5, 0.25, 0.25)
INSERT_TITLE = text(
    """
    INSERT INTO article_sentiments (article_id, title, link, publisher, published_at, language,
        symbols, positive, neutral, negative, score, label, model, scored_at)
    VALUES (:article_id, 'Un titre', :link, 'Banque du Japon', :at, 'en', '{}', 0.5, 0.25, 0.25,
        0.25, 'positive', :model, :at)
    """
)
INSERT_EXPLANATION = text(
    """
    INSERT INTO article_explanations (id, article_id, content, created_at)
    VALUES (:id, :article_id, CAST(:content AS jsonb), :at)
    """
)


def _article(article_id: int, link: str) -> AnalysedArticle:
    return AnalysedArticle(article_id, "Un titre", link, "Banque du Japon", AT, "en", (), SCORES)


def _migrate(database_url: str, step: str) -> None:
    os.environ["DATABASE_URL"] = database_url
    get_settings.cache_clear()
    config = Config("alembic.ini")
    if step == "head":
        command.upgrade(config, "head")
    else:
        command.downgrade(config, step)
    get_settings.cache_clear()


def test_a_page_seen_again_under_a_new_id_is_ignored(database_engine: Engine) -> None:
    link = "https://www.boj.or.jp/en/seen-twice.htm"
    repository = SentimentRepository(database_engine)

    repository.save([_article(910001, link)], {"en": MODEL}, AT)
    repository.save([_article(910002, link)], {"en": MODEL}, AT)

    with database_engine.connect() as connection:
        ids = connection.execute(
            text("SELECT article_id FROM article_sentiments WHERE link = :link"), {"link": link}
        ).scalars()
        assert list(ids) == [910001]


def test_the_migration_keeps_the_latest_twin_and_its_explanation(
    database_engine: Engine, database_url: str
) -> None:
    link = "https://www.boj.or.jp/en/twin.htm"
    _migrate(database_url, "0011")
    try:
        with database_engine.begin() as connection:
            for article_id in (920001, 920002):
                connection.execute(
                    INSERT_TITLE,
                    {"article_id": article_id, "link": link, "at": AT, "model": MODEL},
                )
            connection.execute(
                INSERT_EXPLANATION,
                {
                    "id": uuid.uuid4(),
                    "article_id": 920001,
                    "content": json.dumps({"words": []}),
                    "at": AT,
                },
            )
    finally:
        _migrate(database_url, "head")
    with database_engine.connect() as connection:
        titles = connection.execute(
            text("SELECT article_id FROM article_sentiments WHERE link = :link"), {"link": link}
        ).scalars()
        explained = connection.execute(
            text("SELECT article_id FROM article_explanations WHERE article_id > 920000")
        ).scalars()
        assert list(titles) == [920002]
        assert list(explained) == [920002]
