"""Processus `market-jobs` : le worker des calculs longs de market-engine (ADR-002 D8, ADR-021).

Lancé par `python -m app.workers.job_worker`, dans la même image que l'API mais dans un conteneur
à part : un backtest de plusieurs secondes ne ralentit ni l'API ni le fil des prix. Il prend les
jobs en attente un par un (`FOR UPDATE SKIP LOCKED` : plusieurs workers peuvent tourner), publie
leur progression sur Redis `jobs.events`, et touche un fichier que la vérification de santé de
Docker lit (`heartbeat_file.py`).
"""

import logging
import logging.config
import signal
import threading
from datetime import UTC, datetime
from types import FrameType

from app.core.config import Settings, get_settings
from app.core.database import create_database_engine
from app.core.redis_client import create_redis
from app.services.backtest_repository import BacktestRepository
from app.services.backtest_service import BACKTEST_KIND, BacktestService
from app.services.candle_repository import CandleRepository
from app.services.catalogue_repository import CatalogueRepository
from app.services.execution_parameters_service import ExecutionParametersService
from app.services.execution_service import ExecutionService
from app.services.pairs_backtest_repository import PairsBacktestRepository
from app.services.pairs_backtest_service import PAIRS_KIND, PairsBacktestService
from app.services.simulation_repository import SimulationRepository
from app.services.strategy_study_repository import StrategyStudyRepository
from app.services.strategy_study_service import (
    PATHS_KIND,
    TUNING_KIND,
    UNCERTAINTY_KIND,
    StrategyStudyService,
)
from app.workers.heartbeat_file import beat
from floorlight_jobs import JobRepository, JobWorker, RedisJobEvents
from floorlight_observability import build_logging_config

_logger = logging.getLogger(__name__)

# Sans job en attente, la file est relue chaque seconde : un backtest démarre aussitôt
IDLE_SECONDS = 1.0


def run_jobs(settings: Settings, stop: threading.Event) -> None:
    engine = create_database_engine(settings.database_url)
    redis = create_redis(settings)
    try:
        jobs = JobRepository(engine)
        executions = ExecutionService(
            CatalogueRepository(engine),
            SimulationRepository(engine),
            ExecutionParametersService(engine),
        )
        backtests = BacktestService(
            jobs,
            BacktestRepository(engine),
            CandleRepository(engine),
            executions,
            StrategyStudyRepository(engine),
            lambda: datetime.now(UTC),
        )
        strategy_studies = StrategyStudyService(
            jobs, StrategyStudyRepository(engine), backtests, lambda: datetime.now(UTC)
        )
        pairs_backtests = PairsBacktestService(
            jobs,
            PairsBacktestRepository(engine),
            CandleRepository(engine),
            executions,
            lambda: datetime.now(UTC),
        )
        worker = JobWorker(
            jobs,
            RedisJobEvents(redis, settings.service_name),
            {
                BACKTEST_KIND: backtests.run,
                PAIRS_KIND: pairs_backtests.run,
                TUNING_KIND: strategy_studies.run_tuning,
                PATHS_KIND: strategy_studies.run_paths,
                UNCERTAINTY_KIND: strategy_studies.run_uncertainty,
            },
            lambda: datetime.now(UTC),
            beat=lambda: beat(settings.heartbeat_file),
        )
        _logger.info("worker des calculs longs démarré")
        worker.run_forever(stop, IDLE_SECONDS)
    finally:
        redis.close()
        engine.dispose()
        _logger.info("worker des calculs longs arrêté")


def main() -> None:
    settings = get_settings()
    logging.config.dictConfig(build_logging_config("market-jobs", settings.log_level))
    stop = threading.Event()

    def request_stop(_signal: int, _frame: FrameType | None) -> None:
        stop.set()

    for stop_signal in (signal.SIGTERM, signal.SIGINT):
        signal.signal(stop_signal, request_stop)
    run_jobs(settings, stop)


if __name__ == "__main__":
    main()
