"""Route du fil d'actualités (UI-06, OBJ-03)."""

from typing import Annotated

from fastapi import APIRouter, Depends, Query

from app.api.dependencies import News
from app.api.problems import NOT_FOUND_RESPONSES, VALIDATION_RESPONSES
from app.core.config import API_PREFIX
from app.domain.instrument import SYMBOL_PATTERN
from app.schemas.news import NewsResponse, to_news_response
from floorlight_auth import PERMISSION_RESPONSES, require_permission

router = APIRouter(
    prefix=API_PREFIX,
    tags=["Actualités"],
    dependencies=[Depends(require_permission("market:read"))],
    responses=PERMISSION_RESPONSES,
)

DEFAULT_ARTICLES = 20
MAX_ARTICLES = 100


@router.get(
    "/news",
    operation_id="getNews",
    summary="Actualités financières : titres, dates et liens, de tous les flux ou d'un instrument",
    response_model=NewsResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES},
)
def get_news(
    news: News,
    symbol: Annotated[
        str | None,
        Query(pattern=SYMBOL_PATTERN.pattern, description="Instrument (facultatif), ex. KO"),
    ] = None,
    limit: Annotated[
        int, Query(ge=1, le=MAX_ARTICLES, description="Nombre d'articles")
    ] = DEFAULT_ARTICLES,
) -> NewsResponse:
    return to_news_response(news.headlines(limit, symbol))
