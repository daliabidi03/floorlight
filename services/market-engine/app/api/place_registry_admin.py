"""Route d'administration du registre complet des places (EXT-66).

Le public ne voit que les places qui ont des données (instruments ou indice suivi) ; le registre
entier reste ici, pour les imports : chaque place dit si elle paraît à l'écran public.
"""

from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy import Engine

from app.api.dependencies import Catalogue, MarketClock, get_database_engine
from app.api.instrument_admin import PERMISSION
from app.core.config import API_PREFIX
from app.schemas.place_registry import AdminPlaceResponse, to_admin_place
from app.services.place_registry_service import PlaceRegistryService
from floorlight_auth import PERMISSION_RESPONSES, require_permission

router = APIRouter(
    prefix=f"{API_PREFIX}/admin/place-registry",
    tags=["Données de marché et actualités"],
    dependencies=[Depends(require_permission(PERMISSION))],
    responses=PERMISSION_RESPONSES,
)


@router.get(
    "",
    operation_id="listAllRegisteredPlaces",
    summary="Tout le registre des places, avec celles qui n'ont encore aucune donnée",
    response_model=list[AdminPlaceResponse],
)
def list_all_registered_places(
    engine: Annotated[Engine, Depends(get_database_engine)],
    catalogue: Catalogue,
    clock: MarketClock,
) -> list[AdminPlaceResponse]:
    views = PlaceRegistryService(engine, catalogue).places(clock(), include_empty=True)
    return [to_admin_place(view) for view in views]
