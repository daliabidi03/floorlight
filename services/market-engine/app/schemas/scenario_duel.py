"""Ce qu'ai-service lit d'une partie finie pour le duel (EXT-02, ADR-040 D8)."""

from datetime import date
from decimal import Decimal

from app.schemas.catalogue import CamelModel


class DuelContextResponse(CamelModel):
    code: str
    title: str
    capital: Decimal
    currency: str
    first_day: date
    last_day: date
    symbol: str
    player_value: Decimal
    player_return: float
    reference_value: Decimal
    reference_return: float
