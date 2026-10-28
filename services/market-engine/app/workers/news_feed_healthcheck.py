"""Vérification de santé du conteneur `news-feed` (Docker) : un battement de cœur récent.

Sortie 0 si le processus a écrit son état il y a moins de 2 minutes, 1 sinon. Une collecte
(une vingtaine de flux) peut durer une minute sans battement.
"""

import json
import sys
from datetime import UTC, datetime, timedelta

from redis.exceptions import RedisError

from app.core.config import get_settings
from app.core.redis_client import create_redis
from app.workers.news_feed_worker import NEWS_STATUS_KEY

HEARTBEAT_TIMEOUT = timedelta(minutes=2)


def is_news_feed_alive() -> bool:
    try:
        message = create_redis(get_settings()).get(NEWS_STATUS_KEY)
    except RedisError:
        return False
    if not isinstance(message, str):
        return False
    heartbeat_at = datetime.fromisoformat(json.loads(message)["heartbeatAt"])
    return datetime.now(UTC) - heartbeat_at < HEARTBEAT_TIMEOUT


if __name__ == "__main__":
    sys.exit(0 if is_news_feed_alive() else 1)
