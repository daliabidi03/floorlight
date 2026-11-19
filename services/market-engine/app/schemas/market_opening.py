"""Schéma de `GET /opening` : ce que la barre du haut lit du marché, en une lecture (ADR-094)."""

from pydantic import Field

from app.schemas.catalogue import CamelModel, MarketResponse
from app.schemas.market_status import MarketStatusResponse


class MarketOpeningResponse(CamelModel):
    status: MarketStatusResponse = Field(
        description="Mode des données et état du fil des prix, comme `GET /status`"
    )
    markets: list[MarketResponse] = Field(
        description="Places de cotation et leur état maintenant, comme `GET /markets`"
    )
