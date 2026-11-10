"""Publication sur Redis : chaque cotation sur `market.ticks.<SYMBOLE>` et `quote:latest:<SYMBOLE>`.

Redis ne garde pas les messages publiés : la clé `quote:latest:*` permet à core-api de relire le
dernier prix connu après un redémarrage, et au fil de reprendre là où il s'était arrêté.
"""

import json
from collections.abc import Iterable, Sequence
from datetime import datetime

from redis.asyncio import Redis

from app.domain.quote import Quote, quote_from_message
from app.services.price_feed import FeedStatus
from app.services.quote_channels import (
    STATUS_CHANNEL,
    STATUS_KEY,
    last_real_quote_key,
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
                if quote.is_real and quote.feed_interrupted_since is None:
                    pipeline.set(last_real_quote_key(quote.symbol), message)
                pipeline.publish(ticks_channel(quote.symbol), message)
            await pipeline.execute()

    async def publish_status(self, status: FeedStatus) -> None:
        message = json.dumps(status.to_message())
        async with self.redis.pipeline(transaction=False) as pipeline:
            pipeline.set(STATUS_KEY, message)
            pipeline.publish(STATUS_CHANNEL, message)
            await pipeline.execute()

    async def replay_position(self, settings_version: int) -> datetime | None:
        """Instant virtuel du rejeu en cours, s'il a été publié avec ces mêmes réglages.

        Après un redémarrage du fil, le rejeu reprend là où il s'était arrêté ; après un
        changement de réglages, il repart de la date choisie.
        """
        message = await self.redis.get(STATUS_KEY)
        if message is None:
            return None
        status = json.loads(message)
        replay = status.get("replay")
        if status.get("settingsVersion") != settings_version or not isinstance(replay, dict):
            return None
        return datetime.fromisoformat(str(replay["simulatedAt"]))

    async def last_real_quotes(self, symbols: Iterable[str]) -> dict[str, Quote]:
        """Le dernier vrai cours publié de chaque instrument, par symbole (EXT-56)."""
        wanted = list(symbols)
        if not wanted:
            return {}
        messages = await self.redis.mget([last_real_quote_key(symbol) for symbol in wanted])
        return {
            symbol: quote_from_message(json.loads(message))
            for symbol, message in zip(wanted, messages, strict=True)
            if message is not None
        }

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
