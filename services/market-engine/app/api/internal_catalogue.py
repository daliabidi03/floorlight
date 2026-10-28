"""Catalogue lu par core-api (ADR-012 D6) : instruments actifs et leurs caractéristiques."""

from fastapi import APIRouter

from app.api.dependencies import Catalogue
from app.schemas.internal_catalogue import InternalInstrument, to_internal_instrument

router = APIRouter(tags=["Interne"])


@router.get(
    "/instruments",
    operation_id="listInternalInstruments",
    summary="Instruments actifs, pour le cache de core-api",
    response_model=list[InternalInstrument],
)
def list_internal_instruments(catalogue: Catalogue) -> list[InternalInstrument]:
    return [to_internal_instrument(item) for item in catalogue.search_instruments(None, None)]
