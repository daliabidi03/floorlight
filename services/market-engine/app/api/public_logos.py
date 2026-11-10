"""Route publique `GET /api/v1/market/public/logos/{symbol}` : la petite image d'un instrument
(EXT-65, ADR-055).

Publique : un logo ou un drapeau n'est pas un cours, un visiteur le voit comme un inscrit. Elle
change rarement (`task data:logos`) : le navigateur la garde une semaine. Sans image, 404 : l'écran
montre un monogramme.
"""

from typing import Annotated

from fastapi import APIRouter, Depends, Path, Response
from sqlalchemy import Engine

from app.api.dependencies import get_database_engine
from app.api.problems import NOT_FOUND_RESPONSES
from app.api.public_cache import cached_publicly
from app.core.config import API_PREFIX
from app.domain.instrument import SYMBOL_PATTERN
from app.services.errors import NotFoundError
from app.services.instrument_logo_repository import InstrumentLogoRepository

router = APIRouter(prefix=f"{API_PREFIX}/public/logos", tags=["Public"])

# Une semaine : un logo change au plus à chaque nouveau téléchargement
LOGO_MAX_AGE_SECONDS = 7 * 24 * 3600


@router.get(
    "/{symbol}",
    operation_id="getInstrumentLogo",
    summary="Petite image d'un instrument : logo, drapeau ou matière première (WebP)",
    response_class=Response,
    dependencies=[cached_publicly(LOGO_MAX_AGE_SECONDS)],
    responses={
        200: {"content": {"image/webp": {}}, "description": "L'image, 96 px de côté au plus"},
        **NOT_FOUND_RESPONSES,
    },
)
def get_instrument_logo(
    symbol: Annotated[str, Path(pattern=SYMBOL_PATTERN.pattern)],
    engine: Annotated[Engine, Depends(get_database_engine)],
) -> Response:
    image = InstrumentLogoRepository(engine).image_of(symbol)
    if image is None:
        raise NotFoundError("LOGO_NOT_FOUND", f"Aucune image pour {symbol} : un monogramme suffit.")
    # Une réponse construite ici ne reprend pas les en-têtes posés par la dépendance : la même
    # durée y est écrite
    return Response(
        content=image.image,
        media_type=image.media_type,
        headers={"Cache-Control": f"public, max-age={LOGO_MAX_AGE_SECONDS}"},
    )
