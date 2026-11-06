"""Connexion à Redis (progression des calculs longs), avec des délais courts."""

from redis import Redis

from app.core.config import Settings

SOCKET_TIMEOUT_SECONDS = 2


def create_redis(settings: Settings) -> Redis:
    return Redis(
        host=settings.redis_host,
        port=settings.redis_port,
        password=settings.redis_password,
        decode_responses=True,
        socket_timeout=SOCKET_TIMEOUT_SECONDS,
        socket_connect_timeout=SOCKET_TIMEOUT_SECONDS,
    )
