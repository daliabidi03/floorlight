"""Processus `market-feed` : génère et publie les prix à chaque tick (ADR-007 D5 et D6).

Lancé par `python -m app.workers.price_feed_worker`, dans la même image que l'API mais dans un
conteneur à part : un seul fil des prix, même si l'API est un jour démarrée plusieurs fois.
"""

import asyncio
import logging
import logging.config
import signal
import time
from datetime import UTC, datetime

from redis.exceptions import RedisError

from app.core.config import Settings, get_settings
from app.core.database import create_database_engine
from app.core.redis_client import create_async_redis
from app.services.catalogue_repository import CatalogueRepository
from app.services.price_feed_builder import build_price_feed
from app.services.redis_quote_publisher import RedisQuotePublisher
from floorlight_observability import build_logging_config

_logger = logging.getLogger(__name__)

STATUS_INTERVAL_SECONDS = 5.0


async def run_price_feed(settings: Settings, stop: asyncio.Event) -> None:
    engine = create_database_engine(settings.database_url)
    redis = create_async_redis(settings)
    publisher = RedisQuotePublisher(redis)
    try:
        symbols = [
            instrument.symbol for instrument in CatalogueRepository(engine).list_instruments()
        ]
        latest = await publisher.latest_quotes(symbols)
        feed = build_price_feed(
            engine,
            latest,
            datetime.now(UTC),
            settings.simulation_seed,
            settings.session_hours_override,
        )
        _logger.info(
            "fil des prix démarré",
            extra={
                "mode": feed.settings.mode.value,
                "instruments": len(symbols),
                "resumed": len(latest),
                "isSessionScheduleEnforced": feed.is_session_schedule_enforced,
            },
        )
        await publisher.publish_quotes(feed.initial_quotes(datetime.now(UTC)))
        next_status_at = 0.0
        while not stop.is_set():
            started = time.monotonic()
            now = datetime.now(UTC)
            quotes = feed.tick(now)
            try:
                await publisher.publish_quotes(quotes)
                if started >= next_status_at:
                    await publisher.publish_status(feed.status(now))
                    next_status_at = started + STATUS_INTERVAL_SECONDS
            except RedisError as error:
                # Redis momentanément absent : le fil continue, la publication reprendra.
                _logger.warning("publication impossible", extra={"error": type(error).__name__})
            remaining = feed.settings.tick_interval_seconds - (time.monotonic() - started)
            await _wait(stop, max(0.0, remaining))
    finally:
        await redis.aclose()
        engine.dispose()
        _logger.info("fil des prix arrêté")


async def _wait(stop: asyncio.Event, seconds: float) -> None:
    try:
        await asyncio.wait_for(stop.wait(), timeout=seconds)
    except TimeoutError:
        return


async def _main() -> None:
    settings = get_settings()
    logging.config.dictConfig(build_logging_config("market-feed", settings.log_level))
    stop = asyncio.Event()
    loop = asyncio.get_running_loop()
    for stop_signal in (signal.SIGTERM, signal.SIGINT):
        loop.add_signal_handler(stop_signal, stop.set)
    await run_price_feed(settings, stop)


if __name__ == "__main__":
    asyncio.run(_main())
