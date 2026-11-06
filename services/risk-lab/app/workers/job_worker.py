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
    tests = StressTestService(jobs, StressTestRepository(engine), lambda: datetime.now(UTC))
    worker = JobWorker(
        jobs,
        RedisJobEvents(redis, settings.service_name),
        {STRESS_TEST_KIND: tests.run},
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
