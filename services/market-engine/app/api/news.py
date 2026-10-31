"""Route du fil d'actualités (UI-06, OBJ-03)."""

from typing import Annotated

from fastapi import APIRouter, Depends, Query
from pydantic import StringConstraints

from app.api.dependencies import News
from app.api.problems import NOT_FOUND_RESPONSES, VALIDATION_RESPONSES
from app.core.config import API_PREFIX
from app.domain.instrument import SYMBOL_PATTERN, AssetClass
from app.domain.news import FeedLanguage, NewsPeriod, NewsTheme
from app.schemas.news import (
    NewsFiltersResponse,
    NewsResponse,
    to_news_filters_response,
    to_news_response,
)
from app.schemas.news_feeds import SOURCE_CODE_PATTERN
from app.services.news_service import NewsQuery
from floorlight_auth import PERMISSION_RESPONSES, require_permission

router = APIRouter(
    prefix=API_PREFIX,
    tags=["Actualités"],
    dependencies=[Depends(require_permission("market:read"))],
    responses=PERMISSION_RESPONSES,
)

DEFAULT_ARTICLES = 20
MAX_ARTICLES = 100
# Les positions d'un portefeuille tiennent dans une requête (tableau de bord, ADR-013 D6)
MAX_SYMBOLS = 50
MAX_TITLE_SEARCH = 80

Symbol = Annotated[str, StringConstraints(pattern=SYMBOL_PATTERN.pattern)]


@router.get(
    "/news",
    operation_id="getNews",
    summary="Actualités financières : titres, dates et liens, filtrés par source, langue, thème, "
    "classe d'actifs, instrument, période ou texte du titre",
    response_model=NewsResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES},
)
def get_news(
    news: News,
    symbol: Annotated[
        list[Symbol] | None,
        Query(
            max_length=MAX_SYMBOLS,
            description="Instruments (facultatif, répétable : symbol=KO&symbol=AIR) :"
            " les titres qui concernent l'un d'eux",
        ),
    ] = None,
    source: Annotated[
        str | None,
        Query(pattern=SOURCE_CODE_PATTERN, description="Source citée, ex. BBC_RSS"),
    ] = None,
    language: Annotated[FeedLanguage | None, Query(description="Langue des titres")] = None,
    theme: Annotated[NewsTheme | None, Query(description="Thème des flux")] = None,
    asset_class: Annotated[
        AssetClass | None,
        Query(alias="assetClass", description="Titres d'une classe d'actifs"),
    ] = None,
    period: Annotated[
        NewsPeriod | None,
        Query(description="Titres des dernières 24 heures (DAY), 7 jours (WEEK) ou 30 jours"),
    ] = None,
    title: Annotated[
        str | None,
        Query(max_length=MAX_TITLE_SEARCH, description="Texte cherché dans les titres"),
    ] = None,
    limit: Annotated[
        int, Query(ge=1, le=MAX_ARTICLES, description="Nombre d'articles")
    ] = DEFAULT_ARTICLES,
) -> NewsResponse:
    query = NewsQuery(
        symbols=tuple(dict.fromkeys(symbol or ())),
        source=source,
        language=None if language is None else language.value,
        theme=theme,
        asset_class=asset_class,
        period=period,
        title=title,
    )
    return to_news_response(news.headlines(limit, query))


@router.get(
    "/news/filters",
    operation_id="getNewsFilters",
    summary="Valeurs possibles des filtres des actualités : sources et langues des flux actifs",
    response_model=NewsFiltersResponse,
)
def get_news_filters(news: News) -> NewsFiltersResponse:
    return to_news_filters_response(news.choices())
