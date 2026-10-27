"""Dépendances FastAPI partagées par les routes : elles lisent ce que `create_app` a préparé."""

from collections.abc import Callable
from datetime import datetime
from typing import Annotated

from fastapi import Depends, Request
from redis import Redis
from sqlalchemy import Engine

from app.core.config import Settings
from app.core.database import DatabaseProbe
from app.services.candle_repository import CandleRepository
from app.services.candle_service import CandleService
from app.services.catalogue_repository import CatalogueRepository
from app.services.catalogue_service import CatalogueService
from app.services.data_source_repository import DataSourceRepository
from app.services.market_status_service import MarketStatusService
from app.services.simulation_repository import SimulationRepository


def get_app_settings(request: Request) -> Settings:
    settings: Settings = request.app.state.settings
    return settings


def get_database_probe(request: Request) -> DatabaseProbe:
    probe: DatabaseProbe = request.app.state.database_probe
    return probe


def get_database_engine(request: Request) -> Engine:
    engine: Engine = request.app.state.database_engine
    return engine


def get_redis(request: Request) -> Redis:
    redis: Redis = request.app.state.redis
    return redis


def get_clock(request: Request) -> Callable[[], datetime]:
    """Horloge du service (UTC) ; remplacée par une horloge fixe dans les tests."""
    clock: Callable[[], datetime] = request.app.state.clock
    return clock


def get_catalogue_service(
    engine: Annotated[Engine, Depends(get_database_engine)],
) -> CatalogueService:
    return CatalogueService(CatalogueRepository(engine))


def get_market_status_service(
    redis: Annotated[Redis, Depends(get_redis)],
    engine: Annotated[Engine, Depends(get_database_engine)],
) -> MarketStatusService:
    return MarketStatusService(redis, SimulationRepository(engine))


def get_candle_service(engine: Annotated[Engine, Depends(get_database_engine)]) -> CandleService:
    return CandleService(
        CandleRepository(engine),
        CatalogueRepository(engine),
        SimulationRepository(engine),
        DataSourceRepository(engine),
    )


AppSettings = Annotated[Settings, Depends(get_app_settings)]
Database = Annotated[DatabaseProbe, Depends(get_database_probe)]
Clock = Annotated[Callable[[], datetime], Depends(get_clock)]
Catalogue = Annotated[CatalogueService, Depends(get_catalogue_service)]
MarketStatus = Annotated[MarketStatusService, Depends(get_market_status_service)]
Candles = Annotated[CandleService, Depends(get_candle_service)]
