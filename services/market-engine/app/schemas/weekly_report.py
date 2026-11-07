"""Le corps du rapport hebdomadaire, envoyé par core-api (EXT-12, ADR-040 D5)."""

from datetime import date, datetime

from app.schemas.catalogue import CamelModel


class WeeklySummaryBody(CamelModel):
    total_value: str
    cash: str
    is_valuation_complete: bool
    opening_value: float | None = None
    closing_value: float | None = None
    week_return: float | None = None
    benchmark_name: str
    benchmark_return: float | None = None
    fees_paid: str


class WeeklyPositionBody(CamelModel):
    symbol: str
    quantity: str
    currency: str
    market_value: str | None = None
    unrealized_pnl: str | None = None


class WeeklyOrderBody(CamelModel):
    executed_at: datetime
    symbol: str
    is_buy: bool
    quantity: str
    price: str
    currency: str
    is_automatic: bool


class WeeklyOrdersBody(CamelModel):
    executed_count: int
    buy_count: int
    sell_count: int
    automatic_count: int
    rows: list[WeeklyOrderBody]


class WeeklyAlertBody(CamelModel):
    opened_at: datetime
    message: str
    is_still_open: bool


class WeeklyRiskBody(CamelModel):
    status: str
    historical_var: float | None = None
    annualized_volatility: float | None = None
    max_drawdown: float | None = None
    has_synthetic_history: bool
    alerts: list[WeeklyAlertBody]


class WeeklyReportBody(CamelModel):
    portfolio_name: str
    reference_currency: str
    first_day: date
    last_day: date
    generated_at: datetime
    market_mode: str
    has_synthetic_history: bool
    is_demo_account: bool
    summary: WeeklySummaryBody
    positions: list[WeeklyPositionBody]
    position_count: int
    orders: WeeklyOrdersBody
    risk: WeeklyRiskBody
