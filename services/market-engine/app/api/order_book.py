"""Route du carnet d'ordres simulé (EXT-75), réservée à qui lit les marchés (`market:read`)."""

from typing import Annotated

from fastapi import APIRouter, Depends, Path

from app.api.dependencies import OrderBooks
from app.api.problems import NOT_FOUND_RESPONSES, VALIDATION_RESPONSES
from app.core.config import API_PREFIX
from app.domain.instrument import SYMBOL_PATTERN
from app.schemas.order_book import OrderBookResponse, to_order_book_response
from floorlight_auth import PERMISSION_RESPONSES, require_permission

router = APIRouter(
    prefix=API_PREFIX,
    tags=["Carnet d'ordres"],
    dependencies=[Depends(require_permission("market:read"))],
    responses=PERMISSION_RESPONSES,
)


@router.get(
    "/instruments/{symbol}/order-book",
    operation_id="getOrderBook",
    summary="Carnet d'ordres simulé autour du dernier prix, la séance et ses dernières minutes",
    response_model=OrderBookResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES},
)
def get_order_book(
    symbol: Annotated[str, Path(pattern=SYMBOL_PATTERN.pattern, description="Symbole, ex. KO")],
    books: OrderBooks,
) -> OrderBookResponse:
    return to_order_book_response(books.book_of(symbol))
