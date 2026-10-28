"""Routes de l'administration des flux d'actualités (ADM-02) : liste, ajout, modification,
archivage et réactivation.

Réservées à la permission `market_data:manage` (administrateur, ADR-005 §4) ; chaque action est
inscrite au journal d'audit (ADR-007 D19).
"""

from typing import Annotated, Any

from fastapi import APIRouter, Depends, Path, status

from app.api.dependencies import Clock, NewsFeedAdmin
from app.api.problems import NOT_FOUND_RESPONSES, VALIDATION_RESPONSES
from app.core.config import API_PREFIX
from app.domain.feed_address import FEED_CODE_PATTERN
from app.schemas.news_feeds import (
    NewsFeedCreate,
    NewsFeedResponse,
    NewsFeedsResponse,
    NewsFeedStatusUpdate,
    NewsFeedUpdate,
    to_feed_response,
    to_feeds_response,
)
from app.services.audit_outbox import Author
from floorlight_auth import PERMISSION_RESPONSES, CurrentUser, ProblemDetail, require_permission
from floorlight_observability import current_correlation_id

PERMISSION = "market_data:manage"

router = APIRouter(
    prefix=f"{API_PREFIX}/news-feeds",
    tags=["Données de marché et actualités"],
    dependencies=[Depends(require_permission(PERMISSION))],
    responses=PERMISSION_RESPONSES,
)

CONFLICT: dict[int | str, dict[str, Any]] = {
    status.HTTP_409_CONFLICT: {
        "model": ProblemDetail,
        "description": "Code ou adresse déjà pris, ou flux modifié depuis sa lecture",
    },
}
RULES: dict[int | str, dict[str, Any]] = {
    status.HTTP_422_UNPROCESSABLE_CONTENT: {
        "model": ProblemDetail,
        "description": "Adresse non publique, source qui n'est pas un flux RSS, instrument inconnu",
    },
}

CodePath = Annotated[
    str, Path(pattern=FEED_CODE_PATTERN.pattern, description="Code du flux, ex. ECB_PRESS")
]


def _author(user: CurrentUser, clock: Clock) -> Author:
    return Author(user, current_correlation_id(), clock())


@router.get(
    "",
    operation_id="listNewsFeeds",
    summary="Flux d'actualités : état de leur dernière lecture, titres gardés, sources citables",
    response_model=NewsFeedsResponse,
)
def list_news_feeds(admin: NewsFeedAdmin) -> NewsFeedsResponse:
    return to_feeds_response(admin.current())


@router.post(
    "",
    operation_id="createNewsFeed",
    summary="Ajouter un flux d'actualités (lu à la prochaine collecte, audité)",
    status_code=status.HTTP_201_CREATED,
    response_model=NewsFeedResponse,
    responses={**VALIDATION_RESPONSES, **CONFLICT, **RULES},
)
def create_news_feed(
    feed: NewsFeedCreate, admin: NewsFeedAdmin, user: CurrentUser, clock: Clock
) -> NewsFeedResponse:
    return to_feed_response(admin.create(feed.code, feed.definition(), _author(user, clock)))


@router.put(
    "/{code}",
    operation_id="updateNewsFeed",
    summary="Modifier un flux d'actualités (audité)",
    response_model=NewsFeedResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES, **CONFLICT, **RULES},
)
def update_news_feed(
    code: CodePath, feed: NewsFeedUpdate, admin: NewsFeedAdmin, user: CurrentUser, clock: Clock
) -> NewsFeedResponse:
    updated = admin.update(code, feed.definition(), feed.version, _author(user, clock))
    return to_feed_response(updated)


@router.put(
    "/{code}/status",
    operation_id="changeNewsFeedStatus",
    summary="Archiver un flux (plus lu ni affiché) ou le réactiver (audité)",
    response_model=NewsFeedResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES, **CONFLICT},
)
def change_news_feed_status(
    code: CodePath,
    change: NewsFeedStatusUpdate,
    admin: NewsFeedAdmin,
    user: CurrentUser,
    clock: Clock,
) -> NewsFeedResponse:
    updated = admin.set_active(code, change.is_active, change.version, _author(user, clock))
    return to_feed_response(updated)
