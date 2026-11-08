"""Construction de l'application FastAPI du service."""

import threading
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from datetime import UTC, datetime

from fastapi import FastAPI

from app.api.problems import register_service_problem_handlers
from app.api.routers import protected_router, public_router
from app.core.config import Settings, get_settings
from app.core.database import SqlAlchemyDatabaseProbe, create_database_engine
from app.core.security import build_access_token_verifier
from app.ml.model_store import MlflowModelStore
from app.services.pricing_service import warm_up_pricing_models
from floorlight_auth import install_authentication
from floorlight_observability import instrument_app

DESCRIPTION = (
    "Risk Lab de Floorlight : stress testing IA des banques conventionnelles et "
    "islamiques, actuariat (tarification, sinistralité, provisionnement), explications XAI."
)


def _utc_now() -> datetime:
    return datetime.now(UTC)


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    settings: Settings = app.state.settings
    engine = create_database_engine(settings.database_url)
    app.state.database_engine = engine
    app.state.database_probe = SqlAlchemyDatabaseProbe(engine)
    if settings.warm_up_pricing_models:
        # En arrière-plan : le service répond tout de suite, les modèles suivent vite
        threading.Thread(
            target=warm_up_pricing_models, args=(engine,), name="pricing-warm-up", daemon=True
        ).start()
    yield
    engine.dispose()


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or get_settings()
    app = FastAPI(
        title="Floorlight — risk-lab",
        version=settings.version,
        description=DESCRIPTION,
        lifespan=lifespan,
    )
    app.state.settings = settings
    app.state.clock = _utc_now
    app.state.model_store = MlflowModelStore(settings.mlflow_tracking_uri)
    install_authentication(app, build_access_token_verifier(settings))
    register_service_problem_handlers(app)
    app.include_router(public_router)
    app.include_router(protected_router)
    instrument_app(app)
    return app
