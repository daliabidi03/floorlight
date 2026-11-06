"""Le worker des calculs longs de risk-lab (ADR-002 D8) : une boucle, un job à la fois."""

import asyncio
import logging
import logging.config
import signal
import threading
from datetime import UTC, datetime
from types import FrameType

from app.core.config import Settings, get_settings
from app.core.database import create_database_engine
from app.core.redis_client import create_redis
from app.ml.model_store import MlflowModelStore
from app.services.claim_service import CLAIM_TRAINING_KIND, ClaimService
from app.services.pricing_repository import ClaimModelRepository, PricingRepository
from app.services.pricing_service import PRICING_TRAINING_KIND, PricingService
from app.services.product_repository import ProductRepository
from app.services.product_service import ProductService
from app.services.scenario_repository import ScenarioRepository
from app.services.scenario_service import SCENARIO_GENERATION_KIND, ScenarioService
from app.services.stress_model_service import MODEL_COMPARISON_KIND, StressModelService
from app.services.stress_test_repository import StressTestRepository
from app.services.stress_test_service import STRESS_TEST_KIND, StressTestService
from app.services.study_repository import StudyRepository
from app.services.study_service import RESERVING_KIND, RUIN_KIND, StudyService
from app.services.threshold_repository import ThresholdRepository
from app.workers.heartbeat_file import beat
from floorlight_audit import deliver_audit_events_forever
from floorlight_jobs import JobRepository, JobWorker, RedisJobEvents
from floorlight_observability import build_logging_config

_logger = logging.getLogger(__name__)

PROCESS_NAME = "risk-jobs"
IDLE_SECONDS = 1.0


async def run_jobs(settings: Settings, stop: threading.Event) -> None:
    engine = create_database_engine(settings.database_url)
    redis = create_redis(settings)
    audit_stop = asyncio.Event()
    audit = asyncio.create_task(
        deliver_audit_events_forever(
            engine,
            settings.core_api_internal_url,
            settings.internal_api_token,
            settings.service_name,
            audit_stop,
        )
    )
    try:
        jobs = JobRepository(engine)
        scenarios = ScenarioService(
            jobs,
            ScenarioRepository(engine),
            ThresholdRepository(engine),
            lambda: datetime.now(UTC),
        )
        tests = StressTestService(
            jobs, StressTestRepository(engine), scenarios, lambda: datetime.now(UTC)
        )
        models = StressModelService(
            engine,
            jobs,
            MlflowModelStore(settings.mlflow_tracking_uri),
            lambda: datetime.now(UTC),
        )
        pricing = PricingService(
            jobs,
            PricingRepository(engine),
            ProductService(ProductRepository(engine), lambda: datetime.now(UTC)),
            MlflowModelStore(settings.mlflow_tracking_uri),
            lambda: datetime.now(UTC),
        )
        claims = ClaimService(
            jobs,
            ClaimModelRepository(engine),
            MlflowModelStore(settings.mlflow_tracking_uri),
            lambda: datetime.now(UTC),
        )
        studies = StudyService(
            jobs,
            StudyRepository(engine),
            ProductService(ProductRepository(engine), lambda: datetime.now(UTC)),
            lambda: datetime.now(UTC),
        )
        worker = JobWorker(
            jobs,
            RedisJobEvents(redis, settings.service_name),
            {
                STRESS_TEST_KIND: tests.run,
                SCENARIO_GENERATION_KIND: scenarios.run_generation,
                MODEL_COMPARISON_KIND: models.run,
                PRICING_TRAINING_KIND: pricing.run,
                CLAIM_TRAINING_KIND: claims.run,
                RESERVING_KIND: studies.run_reserving,
                RUIN_KIND: studies.run_ruin,
            },
            lambda: datetime.now(UTC),
            beat=lambda: beat(settings.heartbeat_file),
        )
        _logger.info("worker des calculs longs démarré")
        # Le calcul tourne dans un fil à part ; la livraison de l'audit continue pendant ce temps
        await asyncio.to_thread(worker.run_forever, stop, IDLE_SECONDS)
    finally:
        audit_stop.set()
        await audit
        redis.close()
        engine.dispose()
        _logger.info("worker des calculs longs arrêté")


def main() -> None:
    settings = get_settings()
    logging.config.dictConfig(build_logging_config(PROCESS_NAME, settings.log_level))
    stop = threading.Event()

    def request_stop(_signal: int, _frame: FrameType | None) -> None:
        stop.set()

    for stop_signal in (signal.SIGTERM, signal.SIGINT):
        signal.signal(stop_signal, request_stop)
    asyncio.run(run_jobs(settings, stop))


if __name__ == "__main__":
    main()
