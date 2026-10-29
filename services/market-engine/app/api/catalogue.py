"""Routes du catalogue : places de cotation et instruments (TRD-01, OBJ-02, UI-06).

Lecture réservée à la permission `market:read` (tous les rôles l'ont, ADR-005 §4).
"""

from typing import Annotated

from fastapi import APIRouter, Depends, Path, Query

from app.api.dependencies import Catalogue, Clock, MarketClock, MarketStatus
from app.api.problems import NOT_FOUND_RESPONSES, VALIDATION_RESPONSES
from app.core.config import API_PREFIX
from app.domain.instrument import SYMBOL_PATTERN, AssetClass
from app.schemas.catalogue import (
    InstrumentDetail,
    InstrumentSummary,
    MarketResponse,
    SessionSummaryResponse,
    to_instrument_detail,
    to_instrument_summary,
    to_market_response,
    to_session_summary_response,
)
from floorlight_auth import PERMISSION_RESPONSES, require_permission

router = APIRouter(
    prefix=API_PREFIX,
    tags=["Catalogue"],
    dependencies=[Depends(require_permission("market:read"))],
    responses=PERMISSION_RESPONSES,
)

SymbolPath = Annotated[str, Path(pattern=SYMBOL_PATTERN.pattern, description="Symbole, ex. KO")]


@router.get(
    "/markets",
    operation_id="listMarkets",
    summary="Places de cotation, leurs horaires et leur état maintenant",
    response_model=list[MarketResponse],
)
def list_markets(catalogue: Catalogue, clock: MarketClock) -> list[MarketResponse]:
    return [to_market_response(view) for view in catalogue.describe_markets(clock())]


@router.get(
    "/session-summary",
    operation_id="getSessionSummary",
    summary="Places ouvertes et instruments négociables maintenant",
    response_model=SessionSummaryResponse,
)
def get_session_summary(
    catalogue: Catalogue, status: MarketStatus, market_clock: MarketClock, clock: Clock
) -> SessionSummaryResponse:
    is_enforced = status.current(clock()).is_session_schedule_enforced
    return to_session_summary_response(catalogue.summarize_session(market_clock(), is_enforced))


@router.get(
    "/instruments",
    operation_id="listInstruments",
    summary="Instruments actifs, filtrés par classe d'actif ou par texte (symbole, nom)",
    response_model=list[InstrumentSummary],
    responses=VALIDATION_RESPONSES,
)
def list_instruments(
    catalogue: Catalogue,
    asset_class: Annotated[AssetClass | None, Query(alias="assetClass")] = None,
    query: Annotated[str | None, Query(max_length=50, description="Texte recherché")] = None,
) -> list[InstrumentSummary]:
    return [
        to_instrument_summary(item) for item in catalogue.search_instruments(asset_class, query)
    ]


@router.get(
    "/instruments/{symbol}",
    operation_id="getInstrument",
    summary="Fiche d'un instrument et état de sa place de cotation",
    response_model=InstrumentDetail,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES},
)
def get_instrument(
    symbol: SymbolPath, catalogue: Catalogue, clock: MarketClock
) -> InstrumentDetail:
    return to_instrument_detail(catalogue.get_instrument(symbol, clock()))
