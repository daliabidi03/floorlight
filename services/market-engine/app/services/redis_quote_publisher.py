"""Publication sur Redis : chaque cotation sur `market.ticks.<SYMBOLE>` et `quote:latest:<SYMBOLE>`.

Redis ne garde pas les messages publiés : la clé `quote:latest:*` permet à core-api de relire le
dernier prix connu après un redémarrage, et au fil de reprendre là où il s'était arrêté.
"""

import json
from collections.abc import Iterable, Sequence

from redis.asyncio import Redis

from app.domain.quote import Quote, quote_from_message
from app.services.price_feed import FeedStatus
from app.services.quote_channels import (
    STATUS_CHANNEL,
    STATUS_KEY,
    latest_quote_key,
    ticks_channel,
)


class RedisQuotePublisher:
    def __init__(self, redis: Redis) -> None:
        self.redis = redis

    async def publish_quotes(self, quotes: Sequence[Quote]) -> None:
        if not quotes:
            return
        async with self.redis.pipeline(transaction=False) as pipeline:
            for quote in quotes:
                message = json.dumps(quote.to_message())
                pipeline.set(latest_quote_key(quote.symbol), message)
                pipeline.publish(ticks_channel(quote.symbol), message)
            await pipeline.execute()

    async def publish_status(self, status: FeedStatus) -> None:
        message = json.dumps(status.to_message())
        async with self.redis.pipeline(transaction=False) as pipeline:
            pipeline.set(STATUS_KEY, message)
            pipeline.publish(STATUS_CHANNEL, message)
            await pipeline.execute()

    async def latest_quotes(self, symbols: Iterable[str]) -> dict[str, Quote]:
        """Dernières cotations publiées (avant un redémarrage du fil), par symbole."""
        wanted = list(symbols)
        if not wanted:
            return {}
        messages = await self.redis.mget([latest_quote_key(symbol) for symbol in wanted])
        return {
            symbol: quote_from_message(json.loads(message))
            for symbol, message in zip(wanted, messages, strict=True)
            if message is not None
        }
