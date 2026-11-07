"""Processus `ai-jobs` : le worker des calculs longs d'ai-service (ADR-002 D8, ADR-028 D2).

Lancé par `python -m app.workers.job_worker`, dans la même image que l'API mais dans un conteneur
à part : un entraînement de plusieurs minutes ne ralentit pas les prédictions. Il prend les jobs
en attente un par un (`FOR UPDATE SKIP LOCKED`), publie leur progression sur Redis `jobs.events`,
touche un fichier que la vérification de santé de Docker lit (`heartbeat_file.py`), et livre la
boîte d'envoi du journal d'audit à core-api (`floorlight-audit`).
"""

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
from app.services.asset_score_repository import AssetScoreRepository
from app.services.asset_score_service import AssetScoreService
from app.services.asset_score_training_service import (
    ASSET_SCORE_TRAINING_KIND,
    AssetScoreTrainingService,
)
from app.services.market_history_client import create_market_history, create_news_titles
from app.services.portfolio_holdings_client import create_portfolio_holdings
from app.services.portfolio_recommendation_repository import PortfolioRecommendationRepository
from app.services.portfolio_recommendation_service import (
    PORTFOLIO_RECOMMENDATION_KIND,
    PortfolioRecommendationService,
)
from app.services.scenario_duel_repository import ScenarioDuelRepository
from app.services.scenario_duel_service import SCENARIO_DUEL_KIND, ScenarioDuelService
from app.services.sentiment_repository import SentimentRepository
from app.services.sentiment_scoring_service import (
    SENTIMENT_SCORING_KIND,
    SentimentScoringService,
)
from app.services.title_explanation_repository import TitleExplanationRepository
from app.services.title_explanation_service import (
    TITLE_EXPLANATION_KIND,
    TitleExplanationService,
)
from app.services.trading_agent_repository import TradingAgentRepository
from app.services.trading_agent_service import AGENT_TRAINING_KIND, TradingAgentService
from app.services.trend_model_repository import TrendModelRepository
from app.services.trend_training_service import TREND_TRAINING_KIND, TrendTrainingService
from app.workers.heartbeat_file import beat
from floorlight_audit import deliver_audit_events_forever
from floorlight_jobs import JobRepository, JobWorker, RedisJobEvents
from floorlight_observability import build_logging_config

_logger = logging.getLogger(__name__)

PROCESS_NAME = "ai-jobs"
# Sans job en attente, la file est relue chaque seconde : un entraînement démarre aussitôt
IDLE_SECONDS = 1.0


async def run_jobs(settings: Settings, stop: threading.Event) -> None:
    engine = create_database_engine(settings.database_url)
    redis = create_redis(settings)
    holdings = create_portfolio_holdings(
        settings.core_api_internal_url, settings.internal_api_token
    )
    history = create_market_history(
        settings.market_engine_internal_url, settings.internal_api_token
    )
    news_titles = create_news_titles(
        settings.market_engine_internal_url, settings.internal_api_token
    )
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
        training = TrendTrainingService(
            engine,
            jobs,
            history,
            MlflowModelStore(settings.mlflow_tracking_uri),
            TrendModelRepository(engine),
            SentimentRepository(engine),
            lambda: datetime.now(UTC),
        )
        asset_scores = AssetScoreTrainingService(
            engine,
            jobs,
            history,
            MlflowModelStore(settings.mlflow_tracking_uri),
            AssetScoreRepository(engine),
            lambda: datetime.now(UTC),
        )
        sentiment = SentimentScoringService(
            engine,
            jobs,
            news_titles,
            MlflowModelStore(settings.mlflow_tracking_uri),
            SentimentRepository(engine),
            lambda: datetime.now(UTC),
        )
        store = MlflowModelStore(settings.mlflow_tracking_uri)
        recommendations = PortfolioRecommendationService(
            jobs,
            holdings,
            history,
            AssetScoreService(
                history, store, AssetScoreRepository(engine), lambda: datetime.now(UTC)
            ),
            store,
            PortfolioRecommendationRepository(engine),
            lambda: datetime.now(UTC),
        )
        agent = TradingAgentService(
            jobs,
            history,
            SentimentRepository(engine),
            store,
            TradingAgentRepository(engine),
            lambda: datetime.now(UTC),
        )
        duels = ScenarioDuelService(
            jobs,
            history,
            history,
            SentimentRepository(engine),
            store,
            ScenarioDuelRepository(engine),
            lambda: datetime.now(UTC),
        )
        explanations = TitleExplanationService(
            jobs,
            SentimentRepository(engine),
            TitleExplanationRepository(engine),
            lambda: datetime.now(UTC),
        )
        worker = JobWorker(
            jobs,
            RedisJobEvents(redis, settings.service_name),
            {
                TREND_TRAINING_KIND: training.run,
                ASSET_SCORE_TRAINING_KIND: asset_scores.run,
                SENTIMENT_SCORING_KIND: sentiment.run,
                PORTFOLIO_RECOMMENDATION_KIND: recommendations.run,
                AGENT_TRAINING_KIND: agent.run,
                SCENARIO_DUEL_KIND: duels.run,
                TITLE_EXPLANATION_KIND: explanations.run,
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
        history.client.close()
        holdings.client.close()
        news_titles.client.close()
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
