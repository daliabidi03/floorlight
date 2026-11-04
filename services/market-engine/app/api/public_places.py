"""Route publique des places de cotation, pour la carte de la page d'accueil (EXT-11).

Publique par exception (ADR-005 §6) : elle ne donne que des faits publics, sans aucun prix — ville,
coordonnées, fuseau et état de la séance, calculé sur les horaires et jours fériés publiés.
"""

from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy import Engine

from app.api.dependencies import Catalogue, MarketClock, PublicResponses, get_database_engine
from app.api.public_cache import PRICES_MAX_AGE_SECONDS, cached_publicly
from app.core.config import API_PREFIX
from app.schemas.candles import to_source_response
from app.schemas.public_places import PublicPlacesResponse, to_public_place
from app.services.data_source_repository import DataSourceRepository

LOCATION_SOURCE = "NATURAL_EARTH"

router = APIRouter(prefix=f"{API_PREFIX}/public", tags=["Public"])


@router.get(
    "/places",
    operation_id="listPublicPlaces",
    summary="Places de cotation sur la carte : ville, coordonnées, état de la séance (sans prix)",
    response_model=PublicPlacesResponse,
    dependencies=[cached_publicly(PRICES_MAX_AGE_SECONDS)],
)
def list_public_places(
    catalogue: Catalogue,
    clock: MarketClock,
    engine: Annotated[Engine, Depends(get_database_engine)],
    responses: PublicResponses,
) -> PublicPlacesResponse:
    return responses.get_or_compute(
        "places", PRICES_MAX_AGE_SECONDS, lambda: _public_places(catalogue, clock, engine)
    )


def _public_places(
    catalogue: Catalogue, clock: MarketClock, engine: Engine
) -> PublicPlacesResponse:
    [source] = DataSourceRepository(engine).find_all([LOCATION_SOURCE])
    names = {
        instrument.symbol: instrument.name
        for instrument in catalogue.search_instruments(None, None)
    }
    return PublicPlacesResponse(
        places=[to_public_place(view, names) for view in catalogue.describe_markets(clock())],
        location_source=to_source_response(source),
    )
