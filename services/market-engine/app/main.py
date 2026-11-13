"""Construction de l'application FastAPI du service."""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from datetime import UTC, datetime

import httpx2
from fastapi import FastAPI

from app.api.home_snapshots import home_snapshots
from app.api.openapi_contract import install_exact_openapi
from app.api.problems import register_service_problem_handlers
from app.api.routers import internal_router, protected_router, public_router
from app.core.config import Settings, get_settings
from app.core.database import SqlAlchemyDatabaseProbe, create_database_engine
from app.core.redis_client import create_redis
from app.core.security import build_access_token_verifier
from app.services.catalogue_cache import CatalogueCache
from app.services.platform_pulse import PlatformPulseReader
from app.services.public_response_cache import PublicResponseCache
from app.services.snapshot_warmer import SnapshotWarmer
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
    app.state.database_engine = engine
    app.state.database_probe = SqlAlchemyDatabaseProbe(engine)
    app.state.redis = create_redis(settings)
    # Un seul lecteur du pouls de la plateforme : sa réponse est gardée quelques secondes
    pulse_client = httpx2.Client()
    app.state.platform_pulse = PlatformPulseReader(pulse_client, settings.prometheus_url)
    # Les réponses de l'accueil, préparées d'avance : un visiteur ne paie jamais un calcul (EXT-92)
    warmer = SnapshotWarmer(app.state.public_responses, home_snapshots(engine, app.state.clock))
    if settings.is_snapshot_warmer_enabled:
        warmer.start()
    yield
    warmer.stop()
    app.state.public_responses.close()
    pulse_client.close()
    app.state.redis.close()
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
    app.state.clock = _utc_now
    # Catalogue actif, partagé par les requêtes de ce processus (ADR-016 D11)
    app.state.catalogue_cache = CatalogueCache()
    # Lectures publiques partagées par tous les visiteurs quelques secondes (ADR-029 D2)
    app.state.public_responses = PublicResponseCache()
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
