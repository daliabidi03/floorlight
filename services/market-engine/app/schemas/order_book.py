"""Contrat du carnet d'ordres simulé (EXT-75) : prix et quantités en texte décimal, sans arrondi."""

from datetime import datetime, timedelta

from pydantic import ConfigDict, Field

from app.domain.decimals import without_trailing_zeros
from app.domain.quote import DataSource as QuoteOrigin
from app.domain.quote_route import QuoteProvider
from app.schemas.candles import DataSourceResponse, to_source_response
from app.schemas.catalogue import CamelModel
from app.schemas.executions import DecimalText
from app.services.order_book_service import OrderBookView

ONE_MINUTE = timedelta(minutes=1)


class BookLevelResponse(CamelModel):
    price: DecimalText
    quantity: DecimalText = Field(description="Quantité qui s'ajoute à ce prix")
    cumulative: DecimalText = Field(description="Quantité totale depuis la fourchette")


class ExecutionModelUsedResponse(CamelModel):
    """Ce qui a servi à bâtir le carnet : les réglages du modèle qui exécute les ordres."""

    spread_bps: DecimalText = Field(description="Fourchette complète, en points de base")
    commission_bps: DecimalText = Field(description="Frais de courtage, en points de base")
    impact_coefficient: DecimalText = Field(description="Coefficient k de l'impact (F-TRD-05)")
    annual_volatility: DecimalText
    average_daily_volume: DecimalText
    max_participation: DecimalText = Field(description="Part du volume exécutable par passage")


class SessionResponse(CamelModel):
    previous_close: DecimalText
    open: DecimalText
    high: DecimalText
    low: DecimalText
    volume: int = Field(description="Volume de la séance (0 : non publié, ex. devises)")


class RecentMinuteResponse(CamelModel):
    ended_at: datetime = Field(description="Fin de la minute (UTC)")
    price: DecimalText = Field(description="Dernier prix de la minute")
    change: DecimalText | None = Field(description="Écart avec la minute d'avant")
    volume: int
    source: str = Field(description="Code de la source (voir `minuteSources`)")


class OrderBookResponse(CamelModel):
    model_config = ConfigDict(json_schema_serialization_defaults_required=True)

    symbol: str = Field(examples=["KO"])
    currency: str
    tick_size: DecimalText
    lot_size: DecimalText
    last_price: DecimalText
    quoted_at: datetime = Field(description="Instant du dernier prix sur sa place (UTC)")
    price_origin: QuoteOrigin = Field(description="D'où vient le dernier prix")
    price_provider: QuoteProvider | None = Field(
        description="Le fournisseur du cours réel (BCT : cours officiel), aucun s'il est simulé"
    )
    bid: DecimalText = Field(description="Dernier prix moins une demi-fourchette du modèle")
    ask: DecimalText = Field(description="Dernier prix plus une demi-fourchette du modèle")
    spread: DecimalText = Field(description="Ask moins bid, en devise de cotation")
    bids: list[BookLevelResponse] = Field(description="Du meilleur prix acheteur au moins bon")
    asks: list[BookLevelResponse] = Field(description="Du meilleur prix vendeur au moins bon")
    model: ExecutionModelUsedResponse
    session: SessionResponse
    minutes: list[RecentMinuteResponse] = Field(description="La plus récente d'abord")
    minute_sources: list[DataSourceResponse]
    is_simulated: bool = Field(
        default=True, description="Le carnet est toujours simulé : les vrais carnets sont payants"
    )


def _levels(levels: tuple[object, ...]) -> list[BookLevelResponse]:
    return [BookLevelResponse.model_validate(level, from_attributes=True) for level in levels]


def to_order_book_response(view: OrderBookView) -> OrderBookResponse:
    quote, book, parameters = view.quote, view.book, view.context.parameters
    session = quote.session
    return OrderBookResponse(
        symbol=view.instrument.symbol,
        currency=view.instrument.currency,
        tick_size=view.instrument.tick_size,
        lot_size=view.instrument.lot_size,
        last_price=quote.price,
        quoted_at=quote.market_time,
        price_origin=quote.source,
        price_provider=(
            None if view.instrument.quote_route is None else view.instrument.quote_route.provider
        ),
        bid=book.bid,
        ask=book.ask,
        spread=book.ask - book.bid,
        bids=_levels(book.bids),
        asks=_levels(book.asks),
        model=ExecutionModelUsedResponse(
            spread_bps=without_trailing_zeros(parameters.spread_bps),
            commission_bps=without_trailing_zeros(parameters.commission_bps),
            impact_coefficient=without_trailing_zeros(parameters.impact_coefficient),
            annual_volatility=without_trailing_zeros(view.context.annual_volatility),
            average_daily_volume=without_trailing_zeros(view.context.average_daily_volume),
            max_participation=without_trailing_zeros(parameters.max_participation),
        ),
        session=SessionResponse(
            previous_close=session.previous_close,
            open=session.open,
            high=session.high,
            low=session.low,
            volume=session.volume,
        ),
        minutes=[
            RecentMinuteResponse(
                ended_at=minute.candle.candle.open_time + ONE_MINUTE,
                price=minute.candle.candle.close,
                change=minute.change,
                volume=minute.candle.candle.volume,
                source=minute.candle.source,
            )
            for minute in view.minutes
        ],
        minute_sources=[to_source_response(source) for source in view.minute_sources],
    )
