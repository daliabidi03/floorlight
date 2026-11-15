"""Construction de l'application FastAPI du service."""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from datetime import UTC, datetime

from fastapi import FastAPI

from app.api.openapi_contract import install_exact_openapi
from app.api.problems import register_service_problem_handlers
from app.api.routers import internal_router, protected_router, public_router
from app.core.config import Settings, get_settings
from app.core.database import SqlAlchemyDatabaseProbe, create_database_engine
from app.core.security import build_access_token_verifier
from app.ml.model_store import MlflowModelStore
from app.ml.text_embeddings import E5Embedder
from app.services.asset_score_repository import AssetScoreRepository
from app.services.asset_score_service import AssetScoreService
from app.services.market_history_client import create_market_history, create_news_titles
from app.services.market_signal_service import MarketSignalService
from app.services.portfolio_holdings_client import create_portfolio_holdings
from app.services.sentiment_repository import SentimentRepository
from app.services.trend_model_repository import TrendModelRepository
from app.services.trend_prediction_service import TrendPredictionService
from floorlight_auth import install_authentication
from floorlight_observability import instrument_app

DESCRIPTION = (
    "Service IA des marchés de Floorlight : prédiction de tendances, recommandations "
    "de portefeuille, anomalies, analyse des sentiments, agent de trading RL, explications XAI."
)


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    settings: Settings = app.state.settings
    engine = create_database_engine(settings.database_url)
    app.state.database_engine = engine
    app.state.database_probe = SqlAlchemyDatabaseProbe(engine)
    history = create_market_history(
        settings.market_engine_internal_url, settings.internal_api_token
    )
    app.state.market_history = history
    news_titles = create_news_titles(
        settings.market_engine_internal_url, settings.internal_api_token
    )
    app.state.news_titles = news_titles
    portfolio_holdings = create_portfolio_holdings(
        settings.core_api_internal_url, settings.internal_api_token
    )
    app.state.portfolio_holdings = portfolio_holdings
    app.state.model_store = MlflowModelStore(settings.mlflow_tracking_uri)
    # Un seul service de prédiction : il garde les modèles chargés et les prédictions récentes
    app.state.trend_predictions = TrendPredictionService(
        history,
        app.state.model_store,
        TrendModelRepository(engine),
        SentimentRepository(engine),
        app.state.clock,
    )
    app.state.market_signals = MarketSignalService(history, app.state.clock)
    app.state.asset_scores = AssetScoreService(
        history, app.state.model_store, AssetScoreRepository(engine), app.state.clock
    )
    yield
    history.client.close()
    news_titles.client.close()
    portfolio_holdings.client.close()
    engine.dispose()


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or get_settings()
    app = FastAPI(
        title="Floorlight — ai-service",
        version=settings.version,
        description=DESCRIPTION,
        lifespan=lifespan,
    )
    app.state.settings = settings
    app.state.clock = _utc_now
    # Vecteurs de sens de Dali (ADR-078) : le modèle ne se charge qu'au premier appel
    app.state.text_embedder = E5Embedder()
    install_authentication(app, build_access_token_verifier(settings))
    register_service_problem_handlers(app)
    app.include_router(public_router)
    app.include_router(protected_router)
    app.include_router(internal_router)
    instrument_app(app)
    install_exact_openapi(app)
    return app


def _utc_now() -> datetime:
    return datetime.now(UTC)
