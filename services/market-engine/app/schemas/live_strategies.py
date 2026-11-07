"""Les échanges des stratégies en direct avec core-api (EXT-16)."""

from datetime import date
from decimal import Decimal
from typing import Any
from uuid import UUID

from app.schemas.catalogue import CamelModel


class BacktestStrategyRequest(CamelModel):
    owner_id: UUID
    backtest_id: UUID
    strategy_key: str


class BacktestStrategyResponse(CamelModel):
    name: str
    symbol: str
    currency: str
    template_id: str | None
    rules: dict[str, Any]


class DecisionRequest(CamelModel):
    symbol: str
    rules: dict[str, Any]
    quantity: Decimal
    entry_price: Decimal | None = None
    has_entered: bool
    cash: Decimal


class DecisionResponse(CamelModel):
    close_day: date
    close_price: Decimal
    action: str
    reason: str
    quantity: Decimal
    is_session_open: bool


class ReplayRequest(CamelModel):
    symbol: str
    rules: dict[str, Any]
    first_day: date
    capital: Decimal


class ReplayResponse(CamelModel):
    has_session: bool
    last_day: date | None = None
    last_close: Decimal | None = None
    final_value: Decimal | None = None
    total_return: float | None = None
    trade_count: int | None = None
