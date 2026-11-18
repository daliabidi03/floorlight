"""Schéma interne du catalogue, lu par core-api (ADR-012 D6)."""

from decimal import Decimal

from pydantic import Field

from app.domain.instrument import AssetClass, Instrument
from app.domain.quote_route import QuoteProvider
from app.schemas.catalogue import CamelModel


class InternalInstrument(CamelModel):
    symbol: str
    name: str
    asset_class: AssetClass
    market_code: str
    currency: str = Field(description="Devise de cotation (ISO 4217)")
    tick_size: Decimal
    lot_size: Decimal
    is_tradable: bool
    quote_provider: QuoteProvider | None
    isin: str | None = Field(
        default=None,
        description="Code ISIN, quand le catalogue le connaît (export de l'historique, EXT-147)",
    )


def to_internal_instrument(instrument: Instrument) -> InternalInstrument:
    route = instrument.quote_route
    return InternalInstrument(
        symbol=instrument.symbol,
        name=instrument.name,
        asset_class=instrument.asset_class,
        market_code=instrument.market_code,
        currency=instrument.currency,
        tick_size=instrument.tick_size,
        lot_size=instrument.lot_size,
        is_tradable=instrument.is_tradable,
        quote_provider=None if route is None else route.provider,
        isin=str(instrument.attributes.get("isin")) if instrument.attributes.get("isin") else None,
    )
