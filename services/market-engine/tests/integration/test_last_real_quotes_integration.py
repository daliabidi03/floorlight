"""Le dernier vrai cours gardé dans Redis (`quote:real:*`, EXT-56) : écrit pour une cotation réelle,
jamais pour un prix simulé ni pour un cours republié pendant une interruption du fil."""

import asyncio
from datetime import UTC, datetime
from decimal import Decimal

from redis import Redis

from app.core.config import Settings
from app.core.redis_client import create_async_redis
from app.domain.quote import DataSource, Quote, SessionStatistics
from app.services.redis_quote_publisher import RedisQuotePublisher

NOW = datetime(2026, 11, 10, 15, 0, tzinfo=UTC)
SESSION = SessionStatistics(
    previous_close=Decimal("94.99"),
    open=Decimal("95.00"),
    high=Decimal("95.16"),
    low=Decimal("93.22"),
    volume=1_000,
)


def quote(price: str, source: DataSource, sequence: int, **extra: datetime) -> Quote:
    return Quote("KO", Decimal(price), SESSION, sequence, NOW, source, NOW, **extra)


def test_only_a_real_uninterrupted_price_becomes_the_last_real_one(
    service_settings: Settings, redis_client: Redis
) -> None:
    async def publish_then_read() -> dict[str, Quote]:
        redis = create_async_redis(service_settings)
        try:
            publisher = RedisQuotePublisher(redis)
            await publisher.publish_quotes([quote("93.79", DataSource.REAL_DELAYED, 1)])
            await publisher.publish_quotes([quote("94.10", DataSource.SIMULATED, 2)])
            await publisher.publish_quotes(
                [quote("93.79", DataSource.REAL_DELAYED, 3, feed_interrupted_since=NOW)]
            )
            return await publisher.last_real_quotes(["KO", "AAPL"])
        finally:
            await redis.aclose()

    last_real = asyncio.run(publish_then_read())

    assert set(last_real) == {"KO"}
    assert last_real["KO"].price == Decimal("93.79")
    assert last_real["KO"].sequence == 1
    assert last_real["KO"].feed_interrupted_since is None
    # La dernière cotation publiée, elle, dit que le fil est interrompu
    latest = redis_client.get("quote:latest:KO")
    assert latest is not None
    assert '"feedInterruptedSince": "2026-11-10T15:00:00Z"' in str(latest)
