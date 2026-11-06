"""Routes de l'administration des instruments et des sources de données (ADM-02).

Réservées à la permission `market_data:manage` (administrateur, ADR-005 §4) ; chaque action est
inscrite au journal d'audit (ADR-007 D20).
"""

from typing import Annotated, Any

from fastapi import APIRouter, Depends, Path, Query, Response, status

from app.api.dependencies import (
    Catalogue,
    Clock,
    DataRefreshes,
    DataSourceAdmin,
    InstrumentAdmin,
    MarketStatus,
)
from app.api.problems import NOT_FOUND_RESPONSES, VALIDATION_RESPONSES
from app.core.config import API_PREFIX
from app.domain.csv_document import MEDIA_TYPE as CSV_MEDIA_TYPE
from app.domain.csv_document import csv_document
from app.domain.instrument import SYMBOL_PATTERN, AssetClass
from app.domain.quote_route import QuoteProvider
from app.schemas.instrument_admin import (
    AdminDataSourceResponse,
    AdminInstrumentDetailResponse,
    AdminInstrumentPageResponse,
    AdminInstrumentResponse,
    DataRefreshResponse,
    DataSourceUpdate,
    InstrumentChoicesResponse,
    InstrumentUpdate,
    StatusUpdate,
    to_admin_instrument_detail,
    to_admin_instrument_page,
    to_admin_instrument_response,
    to_data_refresh_response,
    to_data_source_response,
    to_instrument_choices_response,
)
from app.services.audit_outbox import Author
from app.services.data_refresh_service import DataFeed
from app.services.instrument_admin_service import (
    AdminInstrument,
    InstrumentListQuery,
    InstrumentSort,
    InstrumentStatusFilter,
)
from floorlight_auth import PERMISSION_RESPONSES, CurrentUser, ProblemDetail, require_permission
from floorlight_observability import current_correlation_id

PERMISSION = "market_data:manage"

router = APIRouter(
    prefix=API_PREFIX,
    tags=["Données de marché et actualités"],
    dependencies=[Depends(require_permission(PERMISSION))],
    responses=PERMISSION_RESPONSES,
)

CONFLICT: dict[int | str, dict[str, Any]] = {
    status.HTTP_409_CONFLICT: {
        "model": ProblemDetail,
        "description": "Modifié depuis sa lecture",
    },
}
RULES: dict[int | str, dict[str, Any]] = {
    status.HTTP_422_UNPROCESSABLE_CONTENT: {
        "model": ProblemDetail,
        "description": "Lien qui ne respecte pas les règles",
    },
}

SymbolPath = Annotated[str, Path(pattern=SYMBOL_PATTERN.pattern, description="Symbole, ex. KO")]
SourcePath = Annotated[str, Path(pattern=r"^[A-Z][A-Z_]{1,39}$", description="Code de la source")]


def _author(user: CurrentUser, clock: Clock) -> Author:
    return Author(user, current_correlation_id(), clock())


# Les fournisseurs en direct : leur dernière réponse est publiée par le fil des prix
SOURCE_OF_PROVIDER = {QuoteProvider.YAHOO_FINANCE: "REAL_DELAYED", QuoteProvider.BCT: "BCT_RATES"}
DEFAULT_PAGE_SIZE = 50
MAX_PAGE_SIZE = 200
MARKET_CODE_PATTERN = r"^[A-Z][A-Z_]{1,29}$"
ASSET_CLASS_LABELS = {
    AssetClass.EQUITY: "Action",
    AssetClass.BOND: "Obligation",
    AssetClass.COMMODITY: "Matière première",
    AssetClass.FOREX: "Paire de devises",
    AssetClass.INDEX: "Indice",
}
EXPORT_HEADERS = (
    "Symbole",
    "Nom",
    "Classe d'actifs",
    "Place",
    "Devise",
    "Pas de cotation",
    "Quotité",
    "Prix de départ",
    "Symbole chez le fournisseur",
    "Statut",
    "Modifié le (UTC)",
)


def _list_query(
    query: Annotated[
        str | None,
        Query(
            max_length=50,
            description="Texte cherché dans le symbole, le nom, le symbole chez le fournisseur et"
            " l'ISIN, sans casse ni accents",
        ),
    ] = None,
    asset_class: Annotated[AssetClass | None, Query(alias="assetClass")] = None,
    market_code: Annotated[
        str | None, Query(alias="marketCode", pattern=MARKET_CODE_PATTERN)
    ] = None,
    status_filter: Annotated[
        InstrumentStatusFilter, Query(alias="status", description="Actifs, archivés ou tous")
    ] = InstrumentStatusFilter.ALL,
    sort: Annotated[InstrumentSort, Query(description="Colonne du tri")] = InstrumentSort.SYMBOL,
    direction: Annotated[
        str, Query(pattern="^(ASC|DESC)$", description="Sens du tri : ASC ou DESC")
    ] = "ASC",
) -> InstrumentListQuery:
    return InstrumentListQuery(
        text=query,
        asset_class=asset_class,
        market_code=market_code,
        status=status_filter,
        sort=sort,
        is_ascending=direction == "ASC",
    )


ListQuery = Annotated[InstrumentListQuery, Depends(_list_query)]


@router.get(
    "/admin/instruments",
    operation_id="pageManagedInstruments",
    summary="Une page des instruments, archivés compris, filtrés et triés par le serveur",
    response_model=AdminInstrumentPageResponse,
    responses=VALIDATION_RESPONSES,
)
def page_managed_instruments(
    admin: InstrumentAdmin,
    list_query: ListQuery,
    page: Annotated[int, Query(ge=0, le=10_000)] = 0,
    size: Annotated[int, Query(ge=1, le=MAX_PAGE_SIZE)] = DEFAULT_PAGE_SIZE,
) -> AdminInstrumentPageResponse:
    return to_admin_instrument_page(admin.page(list_query, page, size))


@router.get(
    "/admin/instruments/choices",
    operation_id="getInstrumentChoices",
    summary="Places de chaque classe d'actifs présentes au catalogue, pour filtrer la liste",
    response_model=InstrumentChoicesResponse,
)
def get_instrument_choices(admin: InstrumentAdmin) -> InstrumentChoicesResponse:
    return to_instrument_choices_response(admin.choices())


@router.get(
    "/admin/instruments/export",
    operation_id="exportManagedInstruments",
    summary="Exporter en CSV les instruments qui passent les filtres (10 000 au plus), dans "
    "l'ordre du tri",
    response_class=Response,
    responses={
        **VALIDATION_RESPONSES,
        status.HTTP_200_OK: {"content": {"text/csv": {"schema": {"type": "string"}}}},
    },
)
def export_managed_instruments(admin: InstrumentAdmin, list_query: ListQuery) -> Response:
    rows = [_export_row(item) for item in admin.export(list_query)]
    return Response(
        content=csv_document(EXPORT_HEADERS, rows),
        media_type=CSV_MEDIA_TYPE,
        headers={"Content-Disposition": 'attachment; filename="instruments-floorlight.csv"'},
    )


def _export_row(item: AdminInstrument) -> list[str | None]:
    return [
        item.symbol,
        item.name,
        ASSET_CLASS_LABELS[item.asset_class],
        item.market_code,
        item.currency,
        str(item.tick_size).replace(".", ","),
        str(item.lot_size).replace(".", ","),
        str(item.reference_price).replace(".", ","),
        item.history_symbol,
        "actif" if item.is_active else "archivé",
        item.updated_at.isoformat(),
    ]


@router.get(
    "/admin/instruments/{symbol}",
    operation_id="getManagedInstrument",
    summary="Un instrument, archivé ou non : sa version, ses liens officiels et son historique",
    response_model=AdminInstrumentDetailResponse,
    responses=NOT_FOUND_RESPONSES,
)
def get_managed_instrument(
    admin: InstrumentAdmin, catalogue: Catalogue, symbol: SymbolPath
) -> AdminInstrumentDetailResponse:
    return to_admin_instrument_detail(admin.instrument(symbol), catalogue.origin_of(symbol))


@router.put(
    "/admin/instruments/{symbol}",
    operation_id="updateInstrument",
    summary="Corriger les textes descriptifs d'un instrument (audité)",
    response_model=AdminInstrumentResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES, **CONFLICT},
)
def update_instrument(
    symbol: SymbolPath,
    update: InstrumentUpdate,
    admin: InstrumentAdmin,
    user: CurrentUser,
    clock: Clock,
) -> AdminInstrumentResponse:
    updated = admin.update(symbol, update.changes(), update.version, _author(user, clock))
    return to_admin_instrument_response(updated)


@router.put(
    "/admin/instruments/{symbol}/status",
    operation_id="changeInstrumentStatus",
    summary="Masquer un instrument (archivé, ni coté ni affiché) ou le réactiver (audité)",
    response_model=AdminInstrumentResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES, **CONFLICT},
)
def change_instrument_status(
    symbol: SymbolPath,
    change: StatusUpdate,
    admin: InstrumentAdmin,
    user: CurrentUser,
    clock: Clock,
) -> AdminInstrumentResponse:
    updated = admin.set_active(symbol, change.is_active, change.version, _author(user, clock))
    return to_admin_instrument_response(updated)


@router.get(
    "/data-sources",
    operation_id="listDataSources",
    summary="Sources de données citées : nom, lien, licence, dernière récupération, état",
    response_model=list[AdminDataSourceResponse],
)
def list_data_sources(
    admin: DataSourceAdmin, status_service: MarketStatus, clock: Clock
) -> list[AdminDataSourceResponse]:
    delayed = status_service.current(clock()).real_delayed
    last_answers = {
        SOURCE_OF_PROVIDER[provider.provider]: provider.last_success_at
        for provider in (delayed.providers if delayed is not None else [])
        if provider.provider in SOURCE_OF_PROVIDER and provider.last_success_at is not None
    }
    return [to_data_source_response(source) for source in admin.current(last_answers)]


@router.put(
    "/data-sources/{code}",
    operation_id="updateDataSource",
    summary="Corriger le nom, le lien ou la licence d'une source (audité)",
    response_model=AdminDataSourceResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES, **CONFLICT, **RULES},
)
def update_data_source(
    code: SourcePath,
    update: DataSourceUpdate,
    admin: DataSourceAdmin,
    user: CurrentUser,
    clock: Clock,
) -> AdminDataSourceResponse:
    updated = admin.update(code, update.changes(), update.version, _author(user, clock))
    return to_data_source_response(updated)


@router.get(
    "/admin/data-refreshes",
    operation_id="listDataRefreshes",
    summary="Les mises à jour que l'on peut relancer, et où elles en sont",
    response_model=list[DataRefreshResponse],
)
def list_data_refreshes(refreshes: DataRefreshes) -> list[DataRefreshResponse]:
    return [to_data_refresh_response(refresh) for refresh in refreshes.current()]


@router.post(
    "/admin/data-refreshes/{feed}",
    operation_id="requestDataRefresh",
    summary="Relancer une mise à jour : la collecte part dans la minute (audité)",
    status_code=status.HTTP_202_ACCEPTED,
    response_model=DataRefreshResponse,
    responses=VALIDATION_RESPONSES,
)
def request_data_refresh(
    feed: DataFeed, refreshes: DataRefreshes, user: CurrentUser, clock: Clock
) -> DataRefreshResponse:
    return to_data_refresh_response(refreshes.request(feed, _author(user, clock)))
