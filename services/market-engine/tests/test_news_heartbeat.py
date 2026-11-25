"""Le battement de cœur de la collecte des actualités nomme les flux en échec (EXT-241, V-23)."""

import json
from datetime import UTC, datetime

from app.services.news_collector import NewsCollectionReport
from app.workers.news_feed_worker import _heartbeat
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
