"""Processus `official-data` : relève les courbes de taux et les indicateurs officiels toutes les
heures (étape 3, ADR-014).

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
from datetime import UTC, datetime
from types import FrameType

from sqlalchemy.exc import SQLAlchemyError

from app.core.config import Settings, get_settings
from app.core.database import create_database_engine
from app.services.data_source_repository import DataSourceRepository
from app.services.history_download import http_client
from app.services.macro_repository import MacroRepository
from app.services.official_curve_collector import OfficialCurveCollector
from app.services.official_curve_repository import OfficialCurveRepository
from app.services.official_indicator_collector import OfficialIndicatorCollector
from app.services.official_report_repository import OfficialReportRepository
from app.workers.heartbeat_file import beat
from floorlight_observability import build_logging_config

_logger = logging.getLogger(__name__)

COLLECTION_INTERVAL_SECONDS = 3600.0
HEARTBEAT_INTERVAL_SECONDS = 60.0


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
            while not stop.is_set():
                beat(settings.heartbeat_file)
                try:
                    curves.collect()
                    indicators.collect()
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
