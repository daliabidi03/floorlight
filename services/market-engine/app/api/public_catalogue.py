"""Routes publiques du catalogue (ADR-029 D2, D3) : la liste des instruments, leur fiche et les
bougies d'un instrument affichable. Lecture seule, sans donnée de personne, mises en cache ; un
cours de fournisseur tiers n'y apparaît jamais (403 `QUOTE_RESERVED` pour ses bougies)."""

from typing import Annotated, Any

from fastapi import APIRouter, Query, status

from app.api.candles import DEFAULT_CANDLES, MAX_CANDLES
from app.api.catalogue import (
    CURRENCY_PATTERN,
    DEFAULT_PAGE_SIZE,
    MARKET_CODE_PATTERN,
    MAX_PAGE_NUMBER,
    SymbolPath,
)
from app.api.dependencies import Clock, MarketClock, MarketStatus, PublicCatalogue, PublicResponses
from app.api.problems import NOT_FOUND_RESPONSES, VALIDATION_RESPONSES
from app.api.public_cache import PRICES_MAX_AGE_SECONDS, cached_publicly
from app.core.config import API_PREFIX
from app.domain.candles import Timeframe
from app.domain.catalogue_filter import (
    MAX_PAGE_SIZE,
    CatalogueFilter,
    CatalogueSort,
    SortColumn,
    SortDirection,
)
from app.domain.instrument import AssetClass
from app.domain.sector_taxonomy import Sector
from app.schemas.candles import CandlesResponse, to_candles_response
from app.schemas.public_catalogue import (
    PublicInstrumentDetail,
    PublicInstrumentPageResponse,
    to_public_instrument,
    to_public_page,
)
from floorlight_auth import ProblemDetail

router = APIRouter(prefix=f"{API_PREFIX}/public/instruments", tags=["Public"])

RESERVED_RESPONSES: dict[int | str, dict[str, Any]] = {
    status.HTTP_403_FORBIDDEN: {
        "model": ProblemDetail,
        "description": "Cours d'un fournisseur tiers, réservé aux inscrits (QUOTE_RESERVED)",
    },
}


@router.get(
    "/page",
    operation_id="pagePublicInstruments",
    summary="Une page du catalogue pour un visiteur : la dernière cotation des instruments "
    "affichables, aucune pour un cours réservé",
    response_model=PublicInstrumentPageResponse,
    responses=VALIDATION_RESPONSES,
    dependencies=[cached_publicly(PRICES_MAX_AGE_SECONDS)],
)
def page_public_instruments(
    catalogue: PublicCatalogue,
    responses: PublicResponses,
    market_status: MarketStatus,
    market_clock: MarketClock,
    clock: Clock,
    asset_class: Annotated[AssetClass | None, Query(alias="assetClass")] = None,
    market_code: Annotated[
        str | None, Query(alias="marketCode", pattern=MARKET_CODE_PATTERN)
    ] = None,
    sector: Annotated[Sector | None, Query()] = None,
    currency: Annotated[str | None, Query(pattern=CURRENCY_PATTERN)] = None,
    is_tradable_now: Annotated[
        bool,
        Query(alias="isTradableNow", description="Seulement les instruments négociables"),
    ] = False,
    query: Annotated[
        str | None, Query(max_length=50, description="Symbole, nom, ISIN ou secteur")
    ] = None,
    page: Annotated[int, Query(ge=0, le=MAX_PAGE_NUMBER)] = 0,
    size: Annotated[int, Query(ge=1, le=MAX_PAGE_SIZE)] = DEFAULT_PAGE_SIZE,
    sort: Annotated[
        SortColumn | None,
        Query(description="Colonne de tri ; un cours réservé reste à la fin"),
    ] = None,
    order: Annotated[SortDirection, Query(description="Sens du tri")] = SortDirection.ASC,
) -> PublicInstrumentPageResponse:
    catalogue_filter = CatalogueFilter(
        asset_class, market_code, sector, currency, query, is_tradable_now
    )

    chosen_sort = None if sort is None else CatalogueSort(sort, order)

    def build() -> PublicInstrumentPageResponse:
        is_enforced = market_status.current(clock()).is_session_schedule_enforced
        return to_public_page(
            catalogue.page(catalogue_filter, market_clock(), is_enforced, page, size, chosen_sort)
        )

    return responses.get_or_compute(
        ("instruments-page", catalogue_filter, page, size, chosen_sort),
        PRICES_MAX_AGE_SECONDS,
        build,
    )


@router.get(
    "/{symbol}",
    operation_id="getPublicInstrument",
    summary="Fiche d'un instrument pour un visiteur : sans cours de fournisseur tiers",
    response_model=PublicInstrumentDetail,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES},
    dependencies=[cached_publicly(PRICES_MAX_AGE_SECONDS)],
)
def get_public_instrument(
    symbol: SymbolPath,
    catalogue: PublicCatalogue,
    market_clock: MarketClock,
    responses: PublicResponses,
) -> PublicInstrumentDetail:
    return responses.get_or_compute(
        ("instrument", symbol),
        PRICES_MAX_AGE_SECONDS,
        lambda: to_public_instrument(catalogue.instrument(symbol, market_clock())),
    )


@router.get(
    "/{symbol}/candles",
    operation_id="getPublicCandles",
    summary="Bougies d'un instrument affichable à un visiteur (simulé ou calculé sur une courbe)",
    response_model=CandlesResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES, **RESERVED_RESPONSES},
    dependencies=[cached_publicly(PRICES_MAX_AGE_SECONDS)],
)
def get_public_candles(
    symbol: SymbolPath,
    catalogue: PublicCatalogue,
    market_clock: MarketClock,
    responses: PublicResponses,
    timeframe: Annotated[Timeframe, Query(description="Unité de temps")] = Timeframe.D1,
    limit: Annotated[int, Query(ge=1, le=MAX_CANDLES, description="Nombre de bougies")] = (
        DEFAULT_CANDLES
    ),
) -> CandlesResponse:
    return responses.get_or_compute(
        ("candles", symbol, timeframe, limit),
        PRICES_MAX_AGE_SECONDS,
        lambda: to_candles_response(catalogue.chart(symbol, timeframe, limit, market_clock())),
    )
