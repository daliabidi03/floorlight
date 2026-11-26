"""Collecte des actualités (ADR-007 D16) : chaque flux actif est lu, ses articles enregistrés.

Un flux en panne (réseau, format) n'arrête pas les autres : son erreur est notée pour
l'administrateur et la collecte continue. Les articles de plus de 90 jours sont retirés.

Les adresses sont saisies par l'administrateur (ADM-02) : chaque requête, redirections comprises,
ne part que vers un site public (`public_destinations_only`, ADR-007 D19).
"""

import logging
import socket
import time
from collections.abc import Callable
from dataclasses import dataclass, field
from datetime import datetime, timedelta

import httpx2
from sqlalchemy import Engine

from app.domain.feed_address import feed_address_problem, is_public_ip
from app.services.data_source_repository import DataSourceRepository
from app.services.history_download import TIMEOUT_SECONDS, USER_AGENT
from app.services.news_repository import NewsRepository
from app.services.news_sources import NewsFormatError, parse_rss

_logger = logging.getLogger(__name__)

# Politesse envers les éditeurs : une pause entre deux flux.
PAUSE_SECONDS = 0.5
RETENTION = timedelta(days=90)
# Au-delà, le message d'erreur est coupé : il est affiché à l'administrateur, pas archivé.
MAX_ERROR_LENGTH = 300


HTTPS_PORT = 443
Resolver = Callable[[str], list[str]]


class FeedAddressRefusedError(Exception):
    """La requête d'un flux partirait vers une adresse non publique : elle n'est pas envoyée."""


def resolve_addresses(host: str) -> list[str]:
    """Adresses IP du nom, comme le système les résout pour une connexion HTTPS."""
    infos = socket.getaddrinfo(host, HTTPS_PORT, proto=socket.IPPROTO_TCP)
    return sorted({str(info[4][0]) for info in infos})


def public_destinations_only(
    resolve: Resolver = resolve_addresses,
) -> Callable[[httpx2.Request], None]:
    """Contrôle de chaque requête d'un flux, redirections comprises : adresse acceptable, et nom
    qui ne mène qu'à des adresses publiques (jamais au réseau Docker ni aux métadonnées)."""

    def check(request: httpx2.Request) -> None:
        problem = feed_address_problem(str(request.url))
        if problem is not None:
            raise FeedAddressRefusedError(problem)
        host = request.url.host
        try:
            addresses = resolve(host)
        except OSError as error:
            raise FeedAddressRefusedError(f"Site introuvable : {host}.") from error
        if not addresses or not all(is_public_ip(address) for address in addresses):
            raise FeedAddressRefusedError(f"Le site {host} mène à une adresse privée.")

    return check


def news_http_client(resolve: Resolver = resolve_addresses) -> httpx2.Client:
    """Client des flux : redirections suivies, chacune contrôlée."""
    return httpx2.Client(
        headers={"User-Agent": USER_AGENT},
        timeout=TIMEOUT_SECONDS,
        follow_redirects=True,
        event_hooks={"request": [public_destinations_only(resolve)]},
    )


@dataclass(slots=True)
class NewsCollectionReport:
    articles: dict[str, int] = field(default_factory=dict)
    failures: dict[str, str] = field(default_factory=dict)
    # Le nom de chaque flux en échec, pour la supervision (« African Manager », jamais son code
    # « AFRICAN_MANAGER_FR », EXT-241 V-23)
    failure_names: dict[str, str] = field(default_factory=dict)
    purged: int = 0


def collect_news(
    engine: Engine,
    client: httpx2.Client,
    now: datetime,
    pause: Callable[[float], object] = time.sleep,
) -> NewsCollectionReport:
    report = NewsCollectionReport()
    news = NewsRepository(engine)
    keywords = news.keywords()
    without_archiving = news.sources_without_archiving()
    read_sources = set()
    for feed in news.active_feeds():
        pause(PAUSE_SECONDS)
        try:
            response = client.get(feed.url)
            response.raise_for_status()
            items = parse_rss(response.content)
        except (httpx2.HTTPError, NewsFormatError, FeedAddressRefusedError) as error:
            message = str(error)[:MAX_ERROR_LENGTH] or type(error).__name__
            report.failures[feed.code] = message
            report.failure_names[feed.code] = feed.publisher
            news.record_fetch(feed.code, now, message)
            _logger.warning(
                "flux d'actualités en échec", extra={"feed": feed.code, "error": message}
            )
            continue
        news.save(feed, items, now, keywords)
        if feed.source in without_archiving:
            # L'éditeur interdit d'archiver son flux : seuls ses titres actuels restent
            report.purged += news.keep_only(feed.code, [item.link for item in items])
        news.record_fetch(feed.code, now, None)
        report.articles[feed.code] = len(items)
        read_sources.add(feed.source)
    sources = DataSourceRepository(engine)
    for code in sorted(read_sources):
        sources.mark_retrieved(code, now)
    report.purged += news.purge_published_before(now - RETENTION)
    _logger.info(
        "actualités collectées",
        extra={
            "articles": sum(report.articles.values()),
            "failures": len(report.failures),
            "purged": report.purged,
        },
    )
    return report
