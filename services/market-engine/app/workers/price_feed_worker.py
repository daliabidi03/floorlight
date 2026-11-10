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
from pathlib import Path

import httpx2
from redis.asyncio import Redis
from redis.exceptions import RedisError
from sqlalchemy import Engine
from sqlalchemy.exc import SQLAlchemyError

from app.core.config import Settings, get_settings
from app.core.database import create_database_engine
from app.core.redis_client import create_async_redis
from app.domain.candles import CandleSeries, series_of_mode
from app.domain.engine_settings import MarketMode
from app.domain.quote_route import QuoteProvider
from app.domain.refresh_planner import next_batch, next_detailed
from app.services.audit_delivery import deliver_audit_events_forever
from app.services.bct_rates_provider import BctRatesProvider
from app.services.candle_repository import CandleRepository
from app.services.catalogue_repository import CatalogueRepository
from app.services.history_download import http_client
from app.services.history_service import ensure_history
from app.services.market_data_provider import (
    MarketDataProvider,
    YahooChartProvider,
    YahooSparkProvider,
)
from app.services.market_feed import MarketFeed
from app.services.official_curve_provider import OfficialCurveProvider
from app.services.official_curve_repository import OfficialCurveRepository
from app.services.price_feed_builder import build_price_feed
from app.services.quote_channels import WATCHED_SYMBOLS_KEY
from app.services.real_delayed_feed import (
    RealDelayedFeed,
    poll_provider_once,
    poll_symbol_once,
    poll_yahoo_batch_once,
    simulated_settings,
)
from app.services.redis_quote_publisher import RedisQuotePublisher
from app.services.replay_feed_builder import build_replay_feed
from app.services.simulation_repository import SimulationRepository
from app.workers.heartbeat_file import beat
from floorlight_observability import build_logging_config

_logger = logging.getLogger(__name__)

STATUS_INTERVAL_SECONDS = 5.0
CANDLE_FLUSH_SECONDS = 5.0
# Entretien de la table des bougies : purge des bougies en direct, partitions des mois à venir
MAINTENANCE_INTERVAL_SECONDS = 3600.0
SETTINGS_CHECK_SECONDS = 1.0
# Réel différé (ADR-010) : chaque fournisseur reçoit une question toutes les 2 secondes au plus.
# Yahoo est interrogé par paliers (ADR-016 D10) ; la BCT, instrument par instrument, un tour
# toutes les 5 minutes (elle publie un cours par jour). Pendant un repli, l'heure du nouvel essai
# est vérifiée chaque seconde.
# Une courbe officielle change une fois par jour : la relire toutes les 5 minutes suffit
PROVIDER_CYCLE_SECONDS = {
    QuoteProvider.BCT: 300.0,
    QuoteProvider.OFFICIAL_CURVE: 300.0,
}
MIN_PROVIDER_SPACING_SECONDS = 2.0
# Liste des instruments regardés relue toutes les 15 secondes
WATCHED_READ_SECONDS = 15.0
PROVIDER_RETRY_CHECK_SECONDS = 1.0


async def run_price_feed(settings: Settings, stop: asyncio.Event) -> None:
    engine = create_database_engine(settings.database_url)
    redis = create_async_redis(settings)
    publisher = RedisQuotePublisher(redis)
    candles = CandleRepository(engine)
    audit = asyncio.create_task(deliver_audit_events_forever(engine, settings, stop))
    try:
        # Base neuve : plus de 1 000 historiques à créer ; le fil reste « vivant » pendant ce temps
        created = await asyncio.to_thread(
            ensure_history,
            engine,
            datetime.now(UTC).date(),
            lambda: beat(settings.heartbeat_file),
        )
        _logger.info("historique vérifié", extra={"syntheticHistoryCreated": created})
        feed = await _start_feed(engine, publisher, settings)
        while not stop.is_set():
            pollers = _start_provider_polling(feed, engine, redis, stop)
            try:
                has_settings_changed = await _run_ticks(
                    feed, publisher, engine, stop, settings.heartbeat_file
                )
            finally:
                for poller in pollers:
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
            # Sans fournisseur (TUNINDEX, Bourse de Tunis), un instrument reste simulé ; avec un
            # fournisseur, il reprend son dernier vrai cours (EXT-56), jamais un prix simulé
            routes = await asyncio.to_thread(catalogue.quote_routes)
            scales = await asyncio.to_thread(catalogue.provider_price_scales)
            last_real = await publisher.last_real_quotes(routes)
            missing = [symbol for symbol in routes if symbol not in last_real]
            if missing:
                stored = await asyncio.to_thread(
                    CandleRepository(engine).last_real_quotes, missing, now
                )
                last_real.update(stored)
            feed = RealDelayedFeed(simulated, routes, engine_settings, scales, latest, last_real)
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
    feed: MarketFeed,
    publisher: RedisQuotePublisher,
    engine: Engine,
    stop: asyncio.Event,
    heartbeat_file: Path | None,
) -> bool:
    """Fait tourner le fil jusqu'à l'arrêt (False) ou jusqu'à un changement de réglages (True)."""
    candles = CandleRepository(engine)
    simulation = SimulationRepository(engine)
    next_status_at = 0.0
    next_flush_at = time.monotonic() + CANDLE_FLUSH_SECONDS
    next_maintenance_at = 0.0
    next_settings_check_at = time.monotonic() + SETTINGS_CHECK_SECONDS
    while not stop.is_set():
        started = time.monotonic()
        now = datetime.now(UTC)
        quotes = feed.tick(now)
        try:
            await publisher.publish_quotes(quotes)
            if started >= next_status_at:
                await publisher.publish_status(feed.status(now))
                beat(heartbeat_file)
                next_status_at = started + STATUS_INTERVAL_SECONDS
        except RedisError as error:
            # Redis momentanément absent : le fil continue, la publication reprendra.
            _logger.warning("publication impossible", extra={"error": type(error).__name__})
        if started >= next_flush_at:
            await _save_candles(feed, candles)
            next_flush_at = started + CANDLE_FLUSH_SECONDS
        if started >= next_maintenance_at:
            await _maintain_candles(candles, now)
            next_maintenance_at = started + MAINTENANCE_INTERVAL_SECONDS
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


def _start_provider_polling(
    feed: MarketFeed, engine: Engine, redis: Redis, stop: asyncio.Event
) -> list[asyncio.Task[None]]:
    """En Réel différé : une tâche par fournisseur, qui l'interroge pendant que le fil tourne.
    Yahoo, qui sert près d'un millier d'instruments, est interrogé par paliers (ADR-016 D10)."""
    if not isinstance(feed, RealDelayedFeed):
        return []
    return [
        asyncio.create_task(
            _poll_yahoo_by_tiers(feed, redis, stop)
            if provider is QuoteProvider.YAHOO_FINANCE
            else _poll_provider_forever(feed, provider, engine, stop)
        )
        for provider in feed.providers
    ]


async def _watched_symbols(redis: Redis) -> set[str]:
    """Instruments regardés selon core-api (fiche, position, ordre en attente), non expirés."""
    try:
        members = await redis.zrangebyscore(WATCHED_SYMBOLS_KEY, time.time(), "+inf")
    except RedisError as error:
        _logger.warning("instruments regardés illisibles", extra={"error": type(error).__name__})
        return set()
    return {member.decode() if isinstance(member, bytes) else str(member) for member in members}


async def _poll_yahoo_by_tiers(feed: RealDelayedFeed, redis: Redis, stop: asyncio.Event) -> None:
    """Une question toutes les 2 secondes, en alternance : détaillée pour l'instrument regardé
    le plus en retard, groupée pour les 20 autres les plus en retard (`refresh_planner`)."""
    code = QuoteProvider.YAHOO_FINANCE
    with http_client() as client:
        detailed = YahooChartProvider(client)
        batch = YahooSparkProvider(client)
        watched: set[str] = set()
        next_watched_read = 0.0
        is_detailed_turn = True
        while not stop.is_set():
            if time.monotonic() >= next_watched_read:
                watched = await _watched_symbols(redis)
                next_watched_read = time.monotonic() + WATCHED_READ_SECONDS
            now = datetime.now(UTC)
            if not feed.health[code].can_ask(now):
                await _wait(stop, PROVIDER_RETRY_CHECK_SECONDS)
                continue
            states = feed.refresh_states(code, now, watched)
            target = next_detailed(states, now)
            group = [state.symbol for state in next_batch(states, now)]
            if target is None and not group:
                await _wait(stop, PROVIDER_RETRY_CHECK_SECONDS)
                continue
            if target is not None and (is_detailed_turn or not group):
                await asyncio.to_thread(poll_symbol_once, feed, code, detailed, target.symbol, now)
            else:
                await asyncio.to_thread(poll_yahoo_batch_once, feed, batch, group, now)
            is_detailed_turn = not is_detailed_turn
            await _wait(stop, MIN_PROVIDER_SPACING_SECONDS)


def _provider_of(code: QuoteProvider, client: httpx2.Client, engine: Engine) -> MarketDataProvider:
    if code is QuoteProvider.BCT:
        return BctRatesProvider(client, lambda: datetime.now(UTC))
    if code is QuoteProvider.OFFICIAL_CURVE:
        return OfficialCurveProvider(
            OfficialCurveRepository(engine), CatalogueRepository(engine).find_instrument
        )
    return YahooChartProvider(client)


async def _poll_provider_forever(
    feed: RealDelayedFeed, code: QuoteProvider, engine: Engine, stop: asyncio.Event
) -> None:
    """Tour après tour, chaque instrument du fournisseur une fois (politesse envers les sources
    gratuites) ; pendant un repli, `poll_provider_once` attend l'heure du nouvel essai."""
    with http_client() as client:
        provider = _provider_of(code, client, engine)
        while not stop.is_set():
            started = time.monotonic()
            is_answering = await _ask_each_instrument_once(feed, code, provider, stop)
            if is_answering:
                elapsed = time.monotonic() - started
                await _wait(stop, max(0.0, PROVIDER_CYCLE_SECONDS[code] - elapsed))
            else:
                await _wait(stop, PROVIDER_RETRY_CHECK_SECONDS)


async def _ask_each_instrument_once(
    feed: RealDelayedFeed, code: QuoteProvider, provider: MarketDataProvider, stop: asyncio.Event
) -> bool:
    """Un tour : une question par instrument. Faux si le fournisseur est en repli (le tour
    s'arrête jusqu'au prochain essai)."""
    for _ in feed.tickers_of(code):
        asked = await asyncio.to_thread(poll_provider_once, feed, code, provider, datetime.now(UTC))
        if asked is None:
            return False
        await _wait(stop, MIN_PROVIDER_SPACING_SECONDS)
        if stop.is_set():
            break
    return True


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


async def _maintain_candles(candles: CandleRepository, now: datetime) -> None:
    """Purge des bougies en direct trop anciennes, partitions des mois à venir (ADR-018 D2) ; en
    cas d'échec, le fil continue et l'entretien reprend à l'heure suivante."""
    try:
        await asyncio.to_thread(candles.purge_live, now)
        await asyncio.to_thread(candles.prepare_upcoming_months, now)
    except SQLAlchemyError as error:
        _logger.warning("entretien des bougies impossible", extra={"error": type(error).__name__})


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
