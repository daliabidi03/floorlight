"""Collecte des actualités (ADR-007 D16) : chaque flux actif est lu, ses articles enregistrés.

Un flux en panne (réseau, format) n'arrête pas les autres : son erreur est notée pour
l'administrateur et la collecte continue. Les articles de plus de 90 jours sont retirés.
"""

import logging
import time
from collections.abc import Callable
from dataclasses import dataclass, field
from datetime import datetime, timedelta

import httpx2
from sqlalchemy import Engine

from app.services.data_source_repository import DataSourceRepository
from app.services.news_repository import NewsRepository
from app.services.news_sources import NewsFormatError, parse_rss

_logger = logging.getLogger(__name__)

# Politesse envers les éditeurs : une pause entre deux flux.
PAUSE_SECONDS = 0.5
RETENTION = timedelta(days=90)
# Au-delà, le message d'erreur est coupé : il est affiché à l'administrateur, pas archivé.
MAX_ERROR_LENGTH = 300


@dataclass(slots=True)
class NewsCollectionReport:
    articles: dict[str, int] = field(default_factory=dict)
    failures: dict[str, str] = field(default_factory=dict)
    purged: int = 0


def collect_news(
    engine: Engine,
    client: httpx2.Client,
    now: datetime,
    pause: Callable[[float], object] = time.sleep,
) -> NewsCollectionReport:
    report = NewsCollectionReport()
    news = NewsRepository(engine)
    read_sources = set()
    for feed in news.active_feeds():
        pause(PAUSE_SECONDS)
        try:
            response = client.get(feed.url)
            response.raise_for_status()
            items = parse_rss(response.content)
        except (httpx2.HTTPError, NewsFormatError) as error:
            message = str(error)[:MAX_ERROR_LENGTH] or type(error).__name__
            report.failures[feed.code] = message
            news.record_fetch(feed.code, now, message)
            _logger.warning(
                "flux d'actualités en échec", extra={"feed": feed.code, "error": message}
            )
            continue
        news.save(feed, items, now)
        news.record_fetch(feed.code, now, None)
        report.articles[feed.code] = len(items)
        read_sources.add(feed.source)
    sources = DataSourceRepository(engine)
    for code in sorted(read_sources):
        sources.mark_retrieved(code, now)
    report.purged = news.purge_published_before(now - RETENTION)
    _logger.info(
        "actualités collectées",
        extra={
            "articles": sum(report.articles.values()),
            "failures": len(report.failures),
            "purged": report.purged,
        },
    )
    return report
