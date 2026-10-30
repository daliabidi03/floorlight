"""Processus `official-data` : relève les courbes de taux et les indicateurs officiels toutes les
heures, le calendrier économique officiel une fois par jour, et vérifie les liens officiels des
instruments une fois par semaine (étape 3, ADR-014).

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
from datetime import UTC, datetime, timedelta
from types import FrameType

from sqlalchemy.exc import SQLAlchemyError

from app.core.config import Settings, get_settings
from app.core.database import create_database_engine
from app.domain.link_check_schedule import urls_to_check
from app.services.catalogue_repository import CatalogueRepository
from app.services.data_source_repository import DataSourceRepository
from app.services.economic_calendar_collector import EconomicCalendarCollector
from app.services.economic_event_repository import EconomicEventRepository
from app.services.history_download import http_client
from app.services.link_check_repository import LinkCheckRepository
from app.services.link_checker import LinkChecker, LinkOutcome, NetworkUnavailableError
from app.services.macro_repository import MacroRepository
from app.services.official_curve_collector import OfficialCurveCollector
from app.services.official_curve_repository import OfficialCurveRepository
from app.services.official_indicator_collector import OfficialIndicatorCollector
from app.services.official_links import all_links
from app.services.official_report_repository import OfficialReportRepository
from app.workers.heartbeat_file import beat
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


def run_official_data(settings: Settings, stop: threading.Event) -> None:
    engine = create_database_engine(settings.database_url)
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
            next_calendar_run = time.monotonic()
            while not stop.is_set():
                beat(settings.heartbeat_file)
                try:
                    curves.collect()
                    indicators.collect()
                    if time.monotonic() >= next_calendar_run:
                        calendar.collect()
                        next_calendar_run = time.monotonic() + CALENDAR_INTERVAL_SECONDS
                    _check_links_weekly(checker, link_checks, CatalogueRepository(engine), settings)
                except SQLAlchemyError:
                    # Base momentanément indisponible : nouvel essai à la prochaine collecte
                    _logger.exception("relevé des données officielles interrompu")
                next_run = time.monotonic() + COLLECTION_INTERVAL_SECONDS
                while not stop.is_set() and time.monotonic() < next_run:
                    beat(settings.heartbeat_file)
                    stop.wait(HEARTBEAT_INTERVAL_SECONDS)
    finally:
        engine.dispose()
        _logger.info("relevé des données officielles arrêté")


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
