"""Construction de l'application FastAPI du service."""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.api.routers import protected_router, public_router
from app.core.config import Settings, get_settings
from app.core.database import SqlAlchemyDatabaseProbe, create_database_engine
from app.core.security import build_access_token_verifier
from floorlight_auth import install_authentication
from floorlight_observability import instrument_app

DESCRIPTION = (
    "Moteur de marché de Floorlight : génération des prix (Simulé, Rejeu historique, "
    "Réel différé), historique, indicateurs, modèle d'exécution, backtesting, actualités."
)


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    settings: Settings = app.state.settings
    engine = create_database_engine(settings.database_url)
    app.state.database_probe = SqlAlchemyDatabaseProbe(engine)
    yield
    engine.dispose()


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or get_settings()
    app = FastAPI(
        title="Floorlight — market-engine",
        version=settings.version,
        description=DESCRIPTION,
        lifespan=lifespan,
    )
    app.state.settings = settings
    install_authentication(app, build_access_token_verifier(settings))
    app.include_router(public_router)
    app.include_router(protected_router)
    instrument_app(app)
    return app
