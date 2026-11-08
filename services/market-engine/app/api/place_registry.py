"""Routes publiques du registre des places (EXT-24) : des faits publics, sans aucun prix."""

from typing import Annotated

from fastapi import APIRouter, Depends, Path
from sqlalchemy import Engine

from app.api.dependencies import Catalogue, MarketClock, get_database_engine
from app.api.problems import NOT_FOUND_RESPONSES
from app.api.public_cache import PRICES_MAX_AGE_SECONDS, cached_publicly
from app.core.config import API_PREFIX
from app.schemas.candles import to_source_response
from app.schemas.place_registry import (
    PlaceDetailResponse,
    PlaceRegistryResponse,
    to_place_detail,
    to_registered_place,
)
from app.services.data_source_repository import DataSourceRepository
from app.services.place_registry_service import PlaceRegistryService

SOURCE_CODES = ["ISO_MIC_LIST", "WFE_MEMBERS", "EXCHANGE_CALENDARS", "NATURAL_EARTH"]

router = APIRouter(prefix=f"{API_PREFIX}/public/place-registry", tags=["Public"])


def _service(
    engine: Annotated[Engine, Depends(get_database_engine)], catalogue: Catalogue
) -> PlaceRegistryService:
    return PlaceRegistryService(engine, catalogue)


Registry = Annotated[PlaceRegistryService, Depends(_service)]


@router.get(
    "",
    operation_id="listRegisteredPlaces",
    summary="Toutes les places boursières du monde, avec leur état quand il est connu",
    response_model=PlaceRegistryResponse,
    dependencies=[cached_publicly(PRICES_MAX_AGE_SECONDS)],
)
def list_registered_places(
    registry: Registry,
    clock: MarketClock,
    engine: Annotated[Engine, Depends(get_database_engine)],
) -> PlaceRegistryResponse:
    views = registry.places(clock())
    return PlaceRegistryResponse(
        places=[to_registered_place(view) for view in views],
        built_at=views[0].record.built_at,
        sources=[
            to_source_response(source)
            for source in DataSourceRepository(engine).find_all(SOURCE_CODES)
        ],
    )


@router.get(
    "/{mic}",
    operation_id="getRegisteredPlace",
    summary="Une place : ses horaires et jours fermés, son indice et ses composants",
    response_model=PlaceDetailResponse,
    responses=NOT_FOUND_RESPONSES,
    dependencies=[cached_publicly(PRICES_MAX_AGE_SECONDS)],
)
def get_registered_place(
    mic: Annotated[str, Path(pattern=r"^[A-Z0-9]{4}$")], registry: Registry, clock: MarketClock
) -> PlaceDetailResponse:
    return to_place_detail(registry.place(mic, clock()))
