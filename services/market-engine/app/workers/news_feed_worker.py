"""Processus `news-feed` : collecte les actualités toutes les 15 minutes (ADR-007 D16).

Lancé par `python -m app.workers.news_feed_worker`, dans la même image que l'API mais dans un
conteneur à part : un flux en panne ou lent ne ralentit ni l'API ni le fil des prix.
Toutes les 15 secondes, un battement de cœur est écrit dans Redis (`news:status`) ; le processus
touche aussi un fichier, dont la vérification de santé de Docker lit la date sans lancer Python
(`heartbeat_file.py`, ADR-004 §4 ter).
"""

import json
import logging
import logging.config
import signal
import threading
import time
from collections.abc import Callable
from datetime import UTC, datetime
from pathlib import Path
from types import FrameType

from redis import Redis
from redis.exceptions import RedisError
from sqlalchemy.exc import SQLAlchemyError

from app.core.config import Settings, get_settings
from app.core.database import create_database_engine
from app.core.redis_client import create_redis
from app.services.data_refresh_service import DataFeed, DataRefreshService
from app.services.news_collector import NewsCollectionReport, collect_news, news_http_client
from app.workers.heartbeat_file import beat
from app.workers.news_status import NEWS_STATUS_KEY
from floorlight_observability import build_logging_config

_logger = logging.getLogger(__name__)

COLLECTION_INTERVAL_SECONDS = 900.0
HEARTBEAT_INTERVAL_SECONDS = 15.0


def run_news_feed(settings: Settings, stop: threading.Event) -> None:
    engine = create_database_engine(settings.database_url)
    redis = create_redis(settings)
    refreshes = DataRefreshService(engine)
    last: NewsCollectionReport | None = None
    last_run_at: datetime | None = None
    try:
        with news_http_client() as client:
            while not stop.is_set():
                _heartbeat(redis, last_run_at, last, settings.heartbeat_file)
                try:
                    last = collect_news(
                        engine,
                        client,
                        datetime.now(UTC),
                        _pause_between_feeds(
                            redis, last_run_at, last, settings.heartbeat_file, stop
                        ),
                    )
                    last_run_at = datetime.now(UTC)
                except SQLAlchemyError:
                    # Base momentanément indisponible : nouvel essai à la prochaine collecte
                    _logger.exception("collecte des actualités interrompue")
                next_run = time.monotonic() + COLLECTION_INTERVAL_SECONDS
                while not stop.is_set() and time.monotonic() < next_run:
                    _heartbeat(redis, last_run_at, last, settings.heartbeat_file)
                    if refreshes.take(DataFeed.NEWS, datetime.now(UTC)):
                        break
                    stop.wait(HEARTBEAT_INTERVAL_SECONDS)
    finally:
        redis.close()
        engine.dispose()
        _logger.info("collecte des actualités arrêtée")


def _pause_between_feeds(
    redis: Redis,
    last_run_at: datetime | None,
    report: NewsCollectionReport | None,
    heartbeat_file: Path | None,
    stop: threading.Event,
) -> Callable[[float], object]:
    """La pause de politesse entre deux flux : un battement, puis une attente interruptible.

    Une collecte longue dépassait les 120 secondes de la vérification de santé sans battement :
    Docker disait « unhealthy » un service qui travaillait (EXT-244).
    """

    def pause(seconds: float) -> object:
        _heartbeat(redis, last_run_at, report, heartbeat_file)
        return stop.wait(seconds)

    return pause


def _heartbeat(
    redis: Redis,
    last_run_at: datetime | None,
    report: NewsCollectionReport | None,
    heartbeat_file: Path | None,
) -> None:
    status = {
        "heartbeatAt": datetime.now(UTC).isoformat(),
        "lastRunAt": None if last_run_at is None else last_run_at.isoformat(),
        "feedsRead": None if report is None else len(report.articles),
        # Un nom par flux en échec, lisible par l'administrateur (EXT-241, V-23)
        "feedsFailed": None if report is None else sorted(report.failure_names.values()),
    }
    try:
        redis.set(NEWS_STATUS_KEY, json.dumps(status))
    except RedisError:
        _logger.warning("battement de cœur non écrit (Redis indisponible)")
        return
    beat(heartbeat_file)


def main() -> None:
    settings = get_settings()
    logging.config.dictConfig(build_logging_config("news-feed", settings.log_level))
    stop = threading.Event()

    def request_stop(_signal: int, _frame: FrameType | None) -> None:
        stop.set()

    for stop_signal in (signal.SIGTERM, signal.SIGINT):
        signal.signal(stop_signal, request_stop)
    run_news_feed(settings, stop)


if __name__ == "__main__":
    main()
