"""Vérification de santé du conteneur `market-feed` (Docker) : un battement de cœur récent.

Sortie 0 si le fil a publié son état il y a moins de 30 secondes, 1 sinon.
"""

import json
import sys
from datetime import UTC, datetime, timedelta

from redis.exceptions import RedisError

from app.core.config import get_settings
from app.core.redis_client import create_redis
from app.services.quote_channels import HEARTBEAT_TIMEOUT_SECONDS, STATUS_KEY


def is_feed_alive() -> bool:
    try:
        message = create_redis(get_settings()).get(STATUS_KEY)
    except RedisError:
        return False
    if not isinstance(message, str):
        return False
    heartbeat_at = datetime.fromisoformat(json.loads(message)["heartbeatAt"])
    return datetime.now(UTC) - heartbeat_at < timedelta(seconds=HEARTBEAT_TIMEOUT_SECONDS)


if __name__ == "__main__":
    sys.exit(0 if is_feed_alive() else 1)
