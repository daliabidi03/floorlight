"""Routes du catalogue : places de cotation et instruments (TRD-01, OBJ-02, UI-06).

Lecture réservée à la permission `market:read` (tous les rôles l'ont, ADR-005 §4).
"""

from typing import Annotated

from fastapi import APIRouter, Depends, Path, Query, Response

from app.api.dependencies import Catalogue, Clock, LatestQuotes, MarketClock, MarketStatus
from app.api.problems import NOT_FOUND_RESPONSES, VALIDATION_RESPONSES
from app.core.config import API_PREFIX
from app.domain.catalogue_filter import (
    MAX_PAGE_SIZE,
    CatalogueFilter,
    CatalogueSort,
    DayMove,
    SortColumn,
    SortDirection,
)
from app.domain.instrument import SYMBOL_PATTERN, AssetClass
from app.domain.price_provenance import PriceNature
from app.domain.sector_taxonomy import Sector
from app.schemas.catalogue import (
    InstrumentDetail,
    InstrumentPageResponse,
    InstrumentSummary,
    MarketResponse,
    SessionSummaryResponse,
    instrument_summaries_json,
    to_instrument_detail,
    to_instrument_page,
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
MARKET_CODE_PATTERN = r"^[A-Z][A-Z_]{1,29}$"
CURRENCY_PATTERN = r"^[A-Z]{3}$"
DEFAULT_PAGE_SIZE = 50
# Au-delà, une page serait vide pour tout catalogue réaliste : refusée plutôt que calculée
MAX_PAGE_NUMBER = 10_000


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
    summary=(
        "Instruments actifs, filtrés par classe d'actif, par texte (symbole, nom) "
        "ou au catalogue d'origine"
    ),
    response_model=list[InstrumentSummary],
    responses=VALIDATION_RESPONSES,
)
def list_instruments(
    catalogue: Catalogue,
    asset_class: Annotated[AssetClass | None, Query(alias="assetClass")] = None,
    query: Annotated[str | None, Query(max_length=50, description="Texte recherché")] = None,
    featured_only: Annotated[
        bool,
        Query(
            alias="featuredOnly",
            description="Seulement le catalogue d'origine, celui du bandeau des cotations",
        ),
    ] = False,
) -> list[InstrumentSummary] | Response:
    has_no_filter = asset_class is None and (query is None or not query.strip())
    if has_no_filter and featured_only:
        # Le bandeau des cotations : environ 60 instruments au lieu de plus de 1 000 (EXT-129)
        return Response(
            catalogue.featured_catalogue_json(instrument_summaries_json),
            media_type="application/json",
        )
    if has_no_filter:
        # Le catalogue entier (recherche Ctrl+K, bandeau, écrans de trading) : sa réponse est
        # gardée tant qu'aucun instrument ne change (ADR-016 D11)
        return Response(
            catalogue.whole_catalogue_json(instrument_summaries_json),
            media_type="application/json",
        )
    return [
        to_instrument_summary(item)
        for item in catalogue.search_instruments(asset_class, query, featured_only=featured_only)
    ]


@router.get(
    "/instruments/page",
    operation_id="pageInstruments",
    summary="Une page d'instruments filtrés (classe, place, secteur, devise, ouverts maintenant, "
    "sens de la variation du jour, nature de la valeur, texte), avec les options de chaque filtre "
    "et la part de valeurs réelles",
    response_model=InstrumentPageResponse,
    responses=VALIDATION_RESPONSES,
)
def page_instruments(
    catalogue: Catalogue,
    status: MarketStatus,
    quotes: LatestQuotes,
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
    day_move: Annotated[
        DayMove | None,
        Query(alias="dayMove", description="Sens de la variation depuis la clôture de la veille"),
    ] = None,
    price_nature: Annotated[
        PriceNature | None,
        Query(
            alias="priceNature",
            description="Nature de la valeur affichée : officielle, différée, calculée, simulée",
        ),
    ] = None,
    query: Annotated[
        str | None,
        Query(
            max_length=50,
            description="Texte recherché (symbole, nom, ISIN, secteur ; fautes tolérées) : "
            "les mieux trouvés d'abord",
        ),
    ] = None,
    page: Annotated[int, Query(ge=0, le=MAX_PAGE_NUMBER)] = 0,
    size: Annotated[int, Query(ge=1, le=MAX_PAGE_SIZE)] = DEFAULT_PAGE_SIZE,
    sort: Annotated[
        SortColumn | None, Query(description="Colonne de tri ; sans elle, les mieux trouvés")
    ] = None,
    order: Annotated[SortDirection, Query(description="Sens du tri")] = SortDirection.ASC,
) -> InstrumentPageResponse:
    catalogue_filter = CatalogueFilter(
        asset_class, market_code, sector, currency, query, is_tradable_now, day_move, price_nature
    )
    is_enforced = status.current(clock()).is_session_schedule_enforced
    live = catalogue.live_state(market_clock(), is_enforced, quotes)
    chosen_sort = None if sort is None else CatalogueSort(sort, order)
    return to_instrument_page(
        *catalogue.page_instruments(catalogue_filter, live, page, size, chosen_sort),
        catalogue.real_share(live),
    )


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
