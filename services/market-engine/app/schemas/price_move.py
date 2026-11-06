"""Les échanges de « Pourquoi ce prix bouge ? » (EXT-10)."""

from datetime import date, datetime

from pydantic import Field

from app.domain.price_move import day_distance
from app.schemas.catalogue import CamelModel
from app.services.price_move_service import PriceMoveContext


class MoveArticleResponse(CamelModel):
    title: str
    link: str
    published_at: datetime
    publisher: str
    attribution: str
    day_distance: int = Field(description="-1 : la veille ; 0 : le jour même ; 1 : le lendemain")


class MoveEventResponse(CamelModel):
    title: str
    source: str
    zone: str
    day: date
    starts_at: datetime | None
    day_distance: int = Field(description="-1 : la veille ; 0 : le jour même ; 1 : le lendemain")


class PriceMoveContextResponse(CamelModel):
    symbol: str
    day: date
    first_day: date
    last_day: date
    articles: list[MoveArticleResponse]
    events: list[MoveEventResponse]
    sentence: str
    warning: str


def to_context_response(context: PriceMoveContext) -> PriceMoveContextResponse:
    return PriceMoveContextResponse(
        symbol=context.symbol,
        day=context.day,
        first_day=context.first_day,
        last_day=context.last_day,
        articles=[
            MoveArticleResponse(
                title=article.title,
                link=article.link,
                published_at=article.published_at,
                publisher=article.publisher,
                attribution=article.attribution,
                day_distance=day_distance(article.published_at, context.day),
            )
            for article in context.articles
        ],
        events=[
            MoveEventResponse(
                title=event.title,
                source=event.source,
                zone=event.zone.value,
                day=event.day,
                starts_at=event.starts_at,
                day_distance=day_distance(event.day, context.day),
            )
            for event in context.events
        ],
        sentence=context.sentence,
        warning=context.warning,
    )
