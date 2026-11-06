"""Le worker des calculs longs de risk-lab (ADR-002 D8) : une boucle, un job à la fois."""

import logging
import logging.config
import signal
import threading
from datetime import UTC, datetime
from types import FrameType

from app.core.config import get_settings
from app.core.database import create_database_engine
from app.core.redis_client import create_redis
from app.ml.model_store import MlflowModelStore
from app.services.scenario_repository import ScenarioRepository
from app.services.scenario_service import SCENARIO_GENERATION_KIND, ScenarioService
from app.services.stress_model_service import MODEL_COMPARISON_KIND, StressModelService
from app.services.stress_test_repository import StressTestRepository
from app.services.stress_test_service import STRESS_TEST_KIND, StressTestService
from app.workers.heartbeat_file import beat
from floorlight_jobs import JobRepository, JobWorker, RedisJobEvents
from floorlight_observability import build_logging_config

_logger = logging.getLogger(__name__)

PROCESS_NAME = "risk-jobs"
IDLE_SECONDS = 1.0


def main() -> None:
    settings = get_settings()
    logging.config.dictConfig(build_logging_config(PROCESS_NAME, settings.log_level))
    stop = threading.Event()

    def request_stop(_signal: int, _frame: FrameType | None) -> None:
        stop.set()

    for stop_signal in (signal.SIGTERM, signal.SIGINT):
        signal.signal(stop_signal, request_stop)
    engine = create_database_engine(settings.database_url)
    redis = create_redis(settings)
    jobs = JobRepository(engine)
    scenarios = ScenarioService(jobs, ScenarioRepository(engine), lambda: datetime.now(UTC))
    tests = StressTestService(
        jobs, StressTestRepository(engine), scenarios, lambda: datetime.now(UTC)
    )
    models = StressModelService(
        engine,
        jobs,
        MlflowModelStore(settings.mlflow_tracking_uri),
        lambda: datetime.now(UTC),
    )
    worker = JobWorker(
        jobs,
        RedisJobEvents(redis, settings.service_name),
        {
            STRESS_TEST_KIND: tests.run,
            SCENARIO_GENERATION_KIND: scenarios.run_generation,
            MODEL_COMPARISON_KIND: models.run,
        },
        lambda: datetime.now(UTC),
        beat=lambda: beat(settings.heartbeat_file),
    )
    _logger.info("worker des calculs longs démarré")
    try:
        worker.run_forever(stop, IDLE_SECONDS)
    finally:
        redis.close()
        engine.dispose()
        _logger.info("worker des calculs longs arrêté")


if __name__ == "__main__":
    main()
