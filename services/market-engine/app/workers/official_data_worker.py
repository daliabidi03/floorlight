"""Processus `official-data` : relève les courbes de taux et les indicateurs officiels toutes les
heures, le calendrier économique officiel une fois par jour, et vérifie les liens officiels des
instruments une fois par semaine (étape 3, ADR-014). Il recalcule aussi, tous les quarts d'heure,
les mesures de période du résumé des marchés, et chaque jour l'inflation des pays et la vitrine des
stratégies de la page d'accueil (ADR-022) : de longs calculs, qui ne doivent ralentir ni l'API ni
le fil des prix.

Lancé par `python -m app.workers.official_data_worker`, dans la même image que l'API mais dans un
conteneur à part : une source lente ou en panne ne ralentit ni l'API ni le fil des prix. Une
publication officielle change une fois par jour ; la relire toutes les heures la prend au plus tard
une heure après sa sortie, sans charger les serveurs. Le processus touche un fichier à chaque
minute, dont la vérification de santé de Docker lit la date (`heartbeat_file.py`).
"""

import logging
import logging.config
import signal
import threading
import time
from datetime import UTC, date, datetime, timedelta
from pathlib import Path
from types import FrameType

import httpx2
from sqlalchemy.engine import Engine
from sqlalchemy.exc import SQLAlchemyError

from app.core.config import Settings, get_settings
from app.core.database import create_database_engine
from app.core.redis_client import create_redis
from app.domain.link_check_schedule import urls_to_check
from app.services.backtest_repository import BacktestRepository
from app.services.backtest_service import BacktestService
from app.services.candle_repository import CandleRepository
from app.services.candle_service import CandleService
from app.services.catalogue_repository import CatalogueRepository
from app.services.data_refresh_service import DataFeed, DataRefreshService
from app.services.data_source_repository import DataSourceRepository
from app.services.economic_calendar_collector import EconomicCalendarCollector
from app.services.economic_event_repository import EconomicEventRepository
from app.services.execution_parameters_service import ExecutionParametersService
from app.services.execution_service import ExecutionService
from app.services.history_download import HistoryDownloader, http_client
from app.services.history_extension import HistoryExtension
from app.services.link_check_repository import LinkCheckRepository
from app.services.link_checker import LinkChecker, LinkOutcome, NetworkUnavailableError
from app.services.macro_repository import MacroRepository
from app.services.official_curve_collector import OfficialCurveCollector
from app.services.official_curve_repository import OfficialCurveRepository
from app.services.official_indicator_collector import OfficialIndicatorCollector
from app.services.official_links import all_links
from app.services.official_report_repository import OfficialReportRepository
from app.services.period_statistics_repository import PeriodStatisticsRepository
from app.services.period_statistics_service import PeriodStatisticsRefresh
from app.services.real_volume_reconciliation import reconcile_daily_volumes
from app.services.simulation_repository import SimulationRepository
from app.services.strategy_showcase import (
    SHOWCASE_SYMBOLS,
    StrategyShowcaseRefresh,
    StrategyShowcaseRepository,
)
from app.services.strategy_study_repository import StrategyStudyRepository
from app.services.world_inflation_service import CountryIndicatorRepository, WorldInflationCollector
from app.workers.heartbeat_file import beat
from app.workers.history_status import publish_history_status
from floorlight_jobs import JobRepository
from floorlight_observability import build_logging_config

_logger = logging.getLogger(__name__)

COLLECTION_INTERVAL_SECONDS = 3600.0
HEARTBEAT_INTERVAL_SECONDS = 60.0
# Un calendrier change quelques fois par an : relu une fois par jour (ADR-014 D6)
CALENDAR_INTERVAL_SECONDS = 86_400.0
# Liens officiels : chacun revérifié chaque semaine, d'après la date de son relevé (un redémarrage
# ne relance pas la vérification) ; un lien jamais vérifié l'est sans attendre (ADR-014 D7)
LINK_CHECK_INTERVAL = timedelta(days=7)
# Au plus 120 liens par collecte (4 à 5 minutes, une seconde entre deux) : plus de 1 000 liens
# depuis ADR-016, la collecte des courbes et indicateurs n'attend jamais une demi-heure
LINK_CHECK_BATCH = 120
# Mesures de période du résumé des marchés : tous les quarts d'heure ; tant qu'aucun historique
# n'existe (base neuve, le fil des prix le construit), un nouvel essai chaque minute
STATISTICS_INTERVAL_SECONDS = 900.0
# Le volume journalier des séances terminées, remis au volume publié par Yahoo une fois par jour,
# après la clôture de New York et avant la séance du soir du CME (AUD-03, ADR-107 D9)
VOLUME_RECONCILIATION_HOUR_UTC = 22
VOLUME_RECONCILIATION_DAYS = 7
STATISTICS_RETRY_SECONDS = 60.0


def run_official_data(settings: Settings, stop: threading.Event) -> None:
    engine = create_database_engine(settings.database_url)
    redis = create_redis(settings)
    try:
        with http_client() as client:
            curves = OfficialCurveCollector(
                client, OfficialCurveRepository(engine), lambda: datetime.now(UTC)
            )
            indicators = OfficialIndicatorCollector(
                client,
                MacroRepository(engine),
                OfficialReportRepository(engine),
                DataSourceRepository(engine),
                lambda: datetime.now(UTC),
            )
            calendar = EconomicCalendarCollector(
                client,
                EconomicEventRepository(engine),
                DataSourceRepository(engine),
                lambda: datetime.now(UTC),
            )
            link_checks = LinkCheckRepository(engine)
            checker = LinkChecker(client, lambda: datetime.now(UTC))
            statistics = PeriodStatisticsRefresh(
                CandleService(
                    CandleRepository(engine),
                    CatalogueRepository(engine),
                    SimulationRepository(engine),
                    DataSourceRepository(engine),
                ),
                CatalogueRepository(engine),
                PeriodStatisticsRepository(engine),
                lambda: datetime.now(UTC),
                after_each_batch=lambda: beat(settings.heartbeat_file),
            )
            world_inflation = WorldInflationCollector(
                client, CountryIndicatorRepository(engine), lambda: datetime.now(UTC)
            )
            showcase = StrategyShowcaseRefresh(
                BacktestService(
                    JobRepository(engine),
                    BacktestRepository(engine),
                    CandleRepository(engine),
                    ExecutionService(
                        CatalogueRepository(engine),
                        SimulationRepository(engine),
                        ExecutionParametersService(engine),
                    ),
                    StrategyStudyRepository(engine),
                    lambda: datetime.now(UTC),
                ),
                CandleRepository(engine),
                StrategyShowcaseRepository(engine),
                lambda: datetime.now(UTC),
            )
            refreshes = DataRefreshService(engine)
            volumes_reconciled_on: date | None = None
            history_extended_on: date | None = None
            extension = HistoryExtension(
                engine,
                # Seul `chart` est appelé : aucun fichier n'est écrit dans ce dossier
                HistoryDownloader(client, Path("/nonexistent")),
                lambda: datetime.now(UTC),
                after_each=lambda: beat(settings.heartbeat_file),
            )
            next_calendar_run = time.monotonic()
            next_statistics_run = time.monotonic()
            next_showcase_run = time.monotonic()
            while not stop.is_set():
                beat(settings.heartbeat_file)
                next_statistics_run = _refresh_statistics_when_due(statistics, next_statistics_run)
                next_showcase_run = _refresh_showcase_when_due(showcase, next_showcase_run)
                try:
                    curves.collect()
                    indicators.collect()
                    if time.monotonic() >= next_calendar_run:
                        calendar.collect()
                        world_inflation.collect()
                        next_calendar_run = time.monotonic() + CALENDAR_INTERVAL_SECONDS
                    _check_links_weekly(checker, link_checks, CatalogueRepository(engine), settings)
                    volumes_reconciled_on = _reconcile_volumes_daily(
                        engine, settings, volumes_reconciled_on
                    )
                    history_extended_on = _extend_history_daily(extension, history_extended_on)
                    publish_history_status(redis, engine, datetime.now(UTC))
                except SQLAlchemyError:
                    # Base momentanément indisponible : nouvel essai à la prochaine collecte
                    _logger.exception("relevé des données officielles interrompu")
                next_run = time.monotonic() + COLLECTION_INTERVAL_SECONDS
                while not stop.is_set() and time.monotonic() < next_run:
                    beat(settings.heartbeat_file)
                    next_statistics_run = _refresh_statistics_when_due(
                        statistics, next_statistics_run
                    )
                    next_showcase_run = _refresh_showcase_when_due(showcase, next_showcase_run)
                    if refreshes.take(DataFeed.OFFICIAL_DATA, datetime.now(UTC)):
                        next_calendar_run = time.monotonic()
                        break
                    stop.wait(HEARTBEAT_INTERVAL_SECONDS)
    finally:
        redis.close()
        engine.dispose()
        _logger.info("relevé des données officielles arrêté")


def _extend_history_daily(extension: HistoryExtension, done_on: date | None) -> date | None:
    """Une fois par jour (UTC), dès le démarrage : les séances terminées depuis la dernière journée
    connue rejoignent l'historique réel (backtest, stratégies, données des modèles d'IA, EXT-242).
    S'il reste un instrument en échec, nouvel essai à la collecte suivante ; une erreur imprévue
    n'arrête jamais le relevé des courbes et des indicateurs."""
    today = datetime.now(UTC).date()
    if done_on == today:
        return done_on
    try:
        report = extension.run()
    except Exception:
        _logger.exception("historique non prolongé : nouvel essai à la prochaine collecte")
        return done_on
    return today if not report.failed else done_on


def _reconcile_volumes_daily(
    engine: Engine, settings: Settings, done_on: date | None
) -> date | None:
    """Une fois par jour après 22:00 UTC : les séances terminées des 7 derniers jours reprennent le
    volume journalier publié par Yahoo (le fil ne le connaît qu'aux lectures détaillées)."""
    now = datetime.now(UTC)
    if now.hour < VOLUME_RECONCILIATION_HOUR_UTC or done_on == now.date():
        return done_on
    try:
        report = reconcile_daily_volumes(
            engine,
            now.date() - timedelta(days=VOLUME_RECONCILIATION_DAYS),
            now,
            on_progress=lambda: beat(settings.heartbeat_file),
        )
    except httpx2.HTTPError:
        _logger.exception(
            "volumes journaliers non rapprochés : nouvel essai à la prochaine collecte"
        )
        return done_on
    _logger.info("volumes journaliers rapprochés", extra={"report": report})
    return now.date()


def _refresh_statistics_when_due(statistics: PeriodStatisticsRefresh, due: float) -> float:
    """Recalcule les mesures de période si leur heure est venue ; renvoie la prochaine heure."""
    if time.monotonic() < due:
        return due
    try:
        measured = statistics.refresh()
    except SQLAlchemyError:
        _logger.exception("mesures de période non relevées")
        return time.monotonic() + STATISTICS_RETRY_SECONDS
    wait = STATISTICS_INTERVAL_SECONDS if measured > 0 else STATISTICS_RETRY_SECONDS
    return time.monotonic() + wait


def _refresh_showcase_when_due(showcase: StrategyShowcaseRefresh, due: float) -> float:
    """Recalcule la vitrine des stratégies chaque jour (historique et paramètres d'exécution du
    jour) ; tant qu'un historique manque (base neuve), un nouvel essai chaque minute."""
    if time.monotonic() < due:
        return due
    try:
        written = showcase.refresh()
    except SQLAlchemyError:
        _logger.exception("vitrine des stratégies non calculée")
        return time.monotonic() + STATISTICS_RETRY_SECONDS
    complete = written == len(SHOWCASE_SYMBOLS)
    return time.monotonic() + (CALENDAR_INTERVAL_SECONDS if complete else STATISTICS_RETRY_SECONDS)


def _check_links_weekly(
    checker: LinkChecker,
    link_checks: LinkCheckRepository,
    catalogue: CatalogueRepository,
    settings: Settings,
) -> None:
    """Vérifie un lot de liens officiels dus (jamais vérifiés, ou relevés il y a une semaine) ;
    sans réseau, rien n'est enregistré et la vérification reprend à la prochaine collecte."""
    urls = list(dict.fromkeys(link.url for link in all_links(catalogue.list_instruments())))
    known = link_checks.find_all(urls)
    due = urls_to_check(
        urls,
        {url: check.checked_at for url, check in known.items()},
        datetime.now(UTC),
        LINK_CHECK_INTERVAL,
        limit=len(urls),
    )
    if not due:
        return
    batch, remaining = due[:LINK_CHECK_BATCH], len(due[LINK_CHECK_BATCH:])
    beat(settings.heartbeat_file)
    try:
        # Le processus reste « vivant » pour Docker pendant tout le lot
        checks = checker.check_all(batch, after_each=lambda: beat(settings.heartbeat_file))
    except NetworkUnavailableError:
        _logger.warning("liens officiels non vérifiés : réseau indisponible")
        return
    link_checks.save(checks)
    _logger.info(
        "liens officiels vérifiés",
        extra={
            # Liens dus restants, vérifiés aux collectes suivantes
            "remaining": remaining,
            **{outcome.value: sum(c.outcome is outcome for c in checks) for outcome in LinkOutcome},
        },
    )


def main() -> None:
    settings = get_settings()
    logging.config.dictConfig(build_logging_config("official-data", settings.log_level))
    stop = threading.Event()

    def request_stop(_signal: int, _frame: FrameType | None) -> None:
        stop.set()

    for stop_signal in (signal.SIGTERM, signal.SIGINT):
        signal.signal(stop_signal, request_stop)
    run_official_data(settings, stop)


if __name__ == "__main__":
    main()
