"""Routes de l'administration des instruments et des sources de données (ADM-02).

Réservées à la permission `market_data:manage` (administrateur, ADR-005 §4) ; chaque action est
inscrite au journal d'audit (ADR-007 D20).
"""

from typing import Annotated, Any

from fastapi import APIRouter, Depends, Path, status

from app.api.dependencies import Clock, DataSourceAdmin, InstrumentAdmin
from app.api.problems import NOT_FOUND_RESPONSES, VALIDATION_RESPONSES
from app.core.config import API_PREFIX
from app.domain.instrument import SYMBOL_PATTERN
from app.schemas.instrument_admin import (
    AdminDataSourceResponse,
    AdminInstrumentResponse,
    DataSourceUpdate,
    InstrumentCreate,
    InstrumentsAdminResponse,
    InstrumentUpdate,
    StatusUpdate,
    to_admin_instrument_response,
    to_data_source_response,
    to_instruments_admin_response,
)
from app.services.audit_outbox import Author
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
        "description": "Symbole déjà pris, ou modifié depuis sa lecture",
    },
}
RULES: dict[int | str, dict[str, Any]] = {
    status.HTTP_422_UNPROCESSABLE_CONTENT: {
        "model": ProblemDetail,
        "description": "Place, caractéristiques ou lien qui ne respectent pas les règles",
    },
}

SymbolPath = Annotated[str, Path(pattern=SYMBOL_PATTERN.pattern, description="Symbole, ex. KO")]
SourcePath = Annotated[str, Path(pattern=r"^[A-Z][A-Z_]{1,39}$", description="Code de la source")]


def _author(user: CurrentUser, clock: Clock) -> Author:
    return Author(user, current_correlation_id(), clock())


@router.get(
    "/admin/instruments",
    operation_id="listManagedInstruments",
    summary="Tous les instruments, archivés compris, et les places de chaque classe d'actifs",
    response_model=InstrumentsAdminResponse,
)
def list_managed_instruments(admin: InstrumentAdmin) -> InstrumentsAdminResponse:
    return to_instruments_admin_response(admin.current())


@router.post(
    "/admin/instruments",
    operation_id="createInstrument",
    summary="Ajouter un instrument : modèle de sa classe, 5 ans d'historique synthétique (audité)",
    status_code=status.HTTP_201_CREATED,
    response_model=AdminInstrumentResponse,
    responses={**VALIDATION_RESPONSES, **CONFLICT, **RULES},
)
def create_instrument(
    instrument: InstrumentCreate, admin: InstrumentAdmin, user: CurrentUser, clock: Clock
) -> AdminInstrumentResponse:
    created = admin.create(
        instrument.new_instrument(), instrument.reference_price, _author(user, clock)
    )
    return to_admin_instrument_response(created)


@router.put(
    "/admin/instruments/{symbol}",
    operation_id="updateInstrument",
    summary="Modifier les informations descriptives d'un instrument (audité)",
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
    summary="Archiver un instrument (ni coté ni affiché) ou le réactiver (audité)",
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
    summary="Sources de données citées : nom, lien, licence, dernière récupération",
    response_model=list[AdminDataSourceResponse],
)
def list_data_sources(admin: DataSourceAdmin) -> list[AdminDataSourceResponse]:
    return [to_data_source_response(source) for source in admin.current()]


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
