"""Processus `market-feed` : génère et publie les prix à chaque tick (ADR-007 D5, D6, D8, D11).

Lancé par `python -m app.workers.price_feed_worker`, dans la même image que l'API mais dans un
conteneur à part : un seul fil des prix, même si l'API est un jour démarrée plusieurs fois.

À chaque tick : nouveaux prix → cotations publiées sur Redis → bougies mises à jour en mémoire.
Toutes les 5 s, les bougies modifiées sont enregistrées ; toutes les heures, les plus anciennes
sont supprimées (durées de conservation : `LIVE_RETENTION`).

Chaque seconde, la version des réglages est relue : quand l'administrateur change de mode
(Simulé ↔ Rejeu historique) ou de vitesse, le fil en cours s'arrête et le nouveau démarre.
"""

import asyncio
import logging
import logging.config
import signal
import time
from datetime import UTC, datetime

from redis.exceptions import RedisError
from sqlalchemy import Engine
from sqlalchemy.exc import SQLAlchemyError

from app.core.config import Settings, get_settings
from app.core.database import create_database_engine
from app.core.redis_client import create_async_redis
from app.domain.candles import CandleSeries, series_of_mode
from app.domain.engine_settings import MarketMode
from app.services.audit_delivery import deliver_audit_events_forever
from app.services.candle_repository import CandleRepository
from app.services.catalogue_repository import CatalogueRepository
from app.services.history_download import http_client
from app.services.history_service import ensure_history
from app.services.market_data_provider import YahooChartProvider
from app.services.market_feed import MarketFeed
from app.services.price_feed_builder import build_price_feed
from app.services.real_delayed_feed import (
    RealDelayedFeed,
    poll_provider_once,
    simulated_settings,
)
from app.services.redis_quote_publisher import RedisQuotePublisher
from app.services.replay_feed_builder import build_replay_feed
from app.services.simulation_repository import SimulationRepository
from floorlight_observability import build_logging_config

_logger = logging.getLogger(__name__)

STATUS_INTERVAL_SECONDS = 5.0
CANDLE_FLUSH_SECONDS = 5.0
PURGE_INTERVAL_SECONDS = 3600.0
SETTINGS_CHECK_SECONDS = 1.0
# Réel différé : chaque instrument est demandé une fois par minute, une question toutes les
# 2 secondes au plus ; pendant un repli, l'heure du nouvel essai est vérifiée chaque seconde.
PROVIDER_CYCLE_SECONDS = 60.0
MIN_PROVIDER_SPACING_SECONDS = 2.0
PROVIDER_RETRY_CHECK_SECONDS = 1.0


async def run_price_feed(settings: Settings, stop: asyncio.Event) -> None:
    engine = create_database_engine(settings.database_url)
    redis = create_async_redis(settings)
    publisher = RedisQuotePublisher(redis)
    candles = CandleRepository(engine)
    audit = asyncio.create_task(deliver_audit_events_forever(engine, settings, stop))
    try:
        created = await asyncio.to_thread(ensure_history, engine, datetime.now(UTC).date())
        _logger.info("historique vérifié", extra={"syntheticHistoryCreated": created})
        feed = await _start_feed(engine, publisher, settings)
        while not stop.is_set():
            poller = _start_provider_polling(feed, stop)
            try:
                has_settings_changed = await _run_ticks(feed, publisher, engine, stop)
            finally:
                if poller is not None:
                    poller.cancel()
            await _save_candles(feed, candles)
            if has_settings_changed:
                feed = await _start_feed(engine, publisher, settings)
    finally:
        await audit
        await redis.aclose()
        engine.dispose()
        _logger.info("fil des prix arrêté")


async def _start_feed(
    engine: Engine, publisher: RedisQuotePublisher, settings: Settings
) -> MarketFeed:
    """Fil du mode actif ; un rejeu interrompu (redémarrage) reprend là où il s'était arrêté."""
    engine_settings = await asyncio.to_thread(SimulationRepository(engine).engine_settings)
    now = datetime.now(UTC)
    feed: MarketFeed
    if engine_settings.mode is MarketMode.HISTORICAL_REPLAY:
        resume_at = await publisher.replay_position(engine_settings.version)
        if resume_at is None:
            await asyncio.to_thread(CandleRepository(engine).purge_series, CandleSeries.REPLAY)
        feed = await asyncio.to_thread(
            build_replay_feed,
            engine,
            engine_settings,
            now,
            resume_at,
            settings.session_hours_override,
        )
    else:
        is_real_delayed = engine_settings.mode is MarketMode.REAL_DELAYED
        catalogue = CatalogueRepository(engine)
        symbols = [i.symbol for i in catalogue.list_instruments()]
        latest = await publisher.latest_quotes(symbols)
        simulated = await asyncio.to_thread(
            build_price_feed,
            engine,
            simulated_settings(engine_settings) if is_real_delayed else engine_settings,
            latest,
            now,
            settings.simulation_seed,
            settings.session_hours_override,
        )
        feed = simulated
        if is_real_delayed:
            # Les obligations n'ont pas de symbole chez le fournisseur : elles restent simulées
            tickers = await asyncio.to_thread(catalogue.history_symbols)
            scales = await asyncio.to_thread(catalogue.provider_price_scales)
            feed = RealDelayedFeed(simulated, tickers, engine_settings, scales)
    _logger.info(
        "fil des prix démarré",
        extra={
            "mode": engine_settings.mode.value,
            "settingsVersion": engine_settings.version,
            "parametersVersion": engine_settings.parameters_version,
            "replaySpeed": engine_settings.replay_speed,
            "replayStartDate": str(engine_settings.replay_start_date),
        },
    )
    await publisher.publish_status(feed.status(now))
    await publisher.publish_quotes(feed.initial_quotes(now))
    return feed


async def _run_ticks(
    feed: MarketFeed, publisher: RedisQuotePublisher, engine: Engine, stop: asyncio.Event
) -> bool:
    """Fait tourner le fil jusqu'à l'arrêt (False) ou jusqu'à un changement de réglages (True)."""
    candles = CandleRepository(engine)
    simulation = SimulationRepository(engine)
    next_status_at = 0.0
    next_flush_at = time.monotonic() + CANDLE_FLUSH_SECONDS
    next_purge_at = 0.0
    next_settings_check_at = time.monotonic() + SETTINGS_CHECK_SECONDS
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
        if started >= next_settings_check_at:
            next_settings_check_at = started + SETTINGS_CHECK_SECONDS
            if await _has_new_settings(simulation, feed):
                return True
        remaining = feed.settings.tick_interval_seconds - (time.monotonic() - started)
        await _wait(stop, max(0.0, remaining))
    return False


async def _has_new_settings(simulation: SimulationRepository, feed: MarketFeed) -> bool:
    try:
        latest = await asyncio.to_thread(simulation.versions)
    except SQLAlchemyError as error:
        _logger.warning("réglages illisibles", extra={"error": type(error).__name__})
        return False
    return feed.settings.is_outdated_by(latest)


def _start_provider_polling(feed: MarketFeed, stop: asyncio.Event) -> asyncio.Task[None] | None:
    """En Réel différé : tâche qui interroge le fournisseur pendant que le fil tourne."""
    if not isinstance(feed, RealDelayedFeed):
        return None
    return asyncio.create_task(_poll_provider_forever(feed, stop))


async def _poll_provider_forever(feed: RealDelayedFeed, stop: asyncio.Event) -> None:
    """Un instrument à la fois, chacun une fois par minute (politesse envers le fournisseur
    gratuit) ; pendant un repli, `poll_provider_once` attend l'heure du nouvel essai."""
    spacing = max(PROVIDER_CYCLE_SECONDS / max(len(feed.tickers), 1), MIN_PROVIDER_SPACING_SECONDS)
    with http_client() as client:
        provider = YahooChartProvider(client)
        while not stop.is_set():
            asked = await asyncio.to_thread(poll_provider_once, feed, provider, datetime.now(UTC))
            await _wait(stop, spacing if asked is not None else PROVIDER_RETRY_CHECK_SECONDS)


async def _save_candles(feed: MarketFeed, candles: CandleRepository) -> None:
    """Enregistre les bougies modifiées ; en cas d'échec, elles repartent au prochain tour."""
    pending = feed.pending_candles()
    series = series_of_mode(feed.settings.mode)
    try:
        await asyncio.to_thread(candles.save_aggregated, pending, series, feed.candle_source)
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
