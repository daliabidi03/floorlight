"""Battement de cœur de news-feed (vrai Redis) : le fichier suit les seules écritures réussies."""

from datetime import UTC, datetime
from pathlib import Path

from redis import Redis

from app.workers.news_feed_worker import _heartbeat
from app.workers.news_status import NEWS_STATUS_KEY

CLOSED_PORT = 1


def test_the_news_feed_touches_its_file_only_after_writing_redis(
    redis_client: Redis, tmp_path: Path
) -> None:
    heartbeat_file = tmp_path / "news-feed.heartbeat"
    unreachable = Redis(host="127.0.0.1", port=CLOSED_PORT, socket_connect_timeout=1)

    _heartbeat(unreachable, None, None, heartbeat_file)
    assert not heartbeat_file.exists()

    _heartbeat(redis_client, datetime(2026, 10, 29, 9, tzinfo=UTC), None, heartbeat_file)
    assert redis_client.get(NEWS_STATUS_KEY) is not None
    assert heartbeat_file.exists()
