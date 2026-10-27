"""Processus `market-feed` : génère et publie les prix à chaque tick (ADR-007 D5, D6, D8).

Lancé par `python -m app.workers.price_feed_worker`, dans la même image que l'API mais dans un
conteneur à part : un seul fil des prix, même si l'API est un jour démarrée plusieurs fois.

À chaque tick : nouveaux prix → cotations publiées sur Redis → bougies mises à jour en mémoire.
Toutes les 5 s, les bougies modifiées sont enregistrées ; toutes les heures, les plus anciennes
sont supprimées (durées de conservation : `LIVE_RETENTION`).
"""

import asyncio
import logging
import logging.config
import signal
import time
from datetime import UTC, datetime

from redis.exceptions import RedisError
from sqlalchemy.exc import SQLAlchemyError

from app.core.config import Settings, get_settings
from app.core.database import create_database_engine
from app.core.redis_client import create_async_redis
from app.domain.candles import CandleSeries
from app.services.candle_repository import CandleRepository
from app.services.catalogue_repository import CatalogueRepository
from app.services.history_service import ensure_history
from app.services.price_feed import PriceFeed
from app.services.price_feed_builder import build_price_feed
from app.services.redis_quote_publisher import RedisQuotePublisher
from floorlight_observability import build_logging_config

_logger = logging.getLogger(__name__)

STATUS_INTERVAL_SECONDS = 5.0
CANDLE_FLUSH_SECONDS = 5.0
PURGE_INTERVAL_SECONDS = 3600.0


async def run_price_feed(settings: Settings, stop: asyncio.Event) -> None:
    engine = create_database_engine(settings.database_url)
    redis = create_async_redis(settings)
    publisher = RedisQuotePublisher(redis)
    candles = CandleRepository(engine)
    try:
        created = await asyncio.to_thread(ensure_history, engine, datetime.now(UTC).date())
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
                "syntheticHistoryCreated": created,
                "isSessionScheduleEnforced": feed.is_session_schedule_enforced,
            },
        )
        await publisher.publish_quotes(feed.initial_quotes(datetime.now(UTC)))
        await _run_ticks(feed, publisher, candles, stop)
        await _save_candles(feed, candles)
    finally:
        await redis.aclose()
        engine.dispose()
        _logger.info("fil des prix arrêté")


async def _run_ticks(
    feed: PriceFeed, publisher: RedisQuotePublisher, candles: CandleRepository, stop: asyncio.Event
) -> None:
    next_status_at = 0.0
    next_flush_at = time.monotonic() + CANDLE_FLUSH_SECONDS
    next_purge_at = 0.0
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
        if started >= next_flush_at:
            await _save_candles(feed, candles)
            next_flush_at = started + CANDLE_FLUSH_SECONDS
        if started >= next_purge_at:
            await asyncio.to_thread(candles.purge_live, now)
            next_purge_at = started + PURGE_INTERVAL_SECONDS
        remaining = feed.settings.tick_interval_seconds - (time.monotonic() - started)
        await _wait(stop, max(0.0, remaining))


async def _save_candles(feed: PriceFeed, candles: CandleRepository) -> None:
    """Enregistre les bougies modifiées ; en cas d'échec, elles repartent au prochain tour."""
    pending = feed.pending_candles()
    try:
        await asyncio.to_thread(
            candles.save_aggregated, pending, CandleSeries.LIVE, feed.candle_source()
        )
    except SQLAlchemyError as error:
        _logger.warning("bougies non enregistrées", extra={"error": type(error).__name__})
        return
    feed.mark_candles_saved(pending)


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
