"""Le battement de cœur de la collecte des actualités nomme les flux en échec (EXT-241, V-23)."""

import json
import threading
from datetime import UTC, datetime
from pathlib import Path

from app.services.news_collector import NewsCollectionReport
from app.workers.news_feed_worker import _heartbeat, _pause_between_feeds
from app.workers.news_status import NEWS_STATUS_KEY


class RecordingRedis:
    def __init__(self) -> None:
        self.values: dict[str, str] = {}

    def set(self, key: str, value: str) -> None:
        self.values[key] = value


def test_a_failed_feed_is_named_by_its_publisher_never_by_its_code() -> None:
    report = NewsCollectionReport(
        articles={"BBC_RSS": 12},
        failures={"AFRICAN_MANAGER_FR": "HTTP 503"},
        failure_names={"AFRICAN_MANAGER_FR": "African Manager"},
    )
    redis = RecordingRedis()

    _heartbeat(redis, datetime(2026, 11, 25, 21, 0, tzinfo=UTC), report, None)  # type: ignore[arg-type]

    status = json.loads(redis.values[NEWS_STATUS_KEY])
    assert status["feedsFailed"] == ["African Manager"]
    assert status["feedsRead"] == 1


def test_a_long_collection_beats_between_two_feeds_and_stops_at_once(tmp_path: Path) -> None:
    """Sans battement pendant la collecte, Docker disait le service « unhealthy » (EXT-244)."""
    redis = RecordingRedis()
    heartbeat_file = tmp_path / "news-feed.heartbeat"
    stop = threading.Event()
    stop.set()

    pause = _pause_between_feeds(redis, None, None, heartbeat_file, stop)  # type: ignore[arg-type]

    assert pause(60) is True
    assert NEWS_STATUS_KEY in redis.values
    assert heartbeat_file.exists()
