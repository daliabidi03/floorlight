"""La capitalisation calculée du filtre islamique (F-EXT-10), à la main."""

from datetime import UTC, date, datetime
from decimal import Decimal

from app.domain.fundamentals import CompanyFigure, FundamentalMetric
from app.domain.quote import DataSource as QuoteSource
from app.services.fundamentals_service import (
    EquityRatios,
    EquitySheet,
    FigureLine,
    PriceUsed,
    RatiosStatus,
)
from app.services.islamic_screening_service import _balance_of

AT = datetime(2026, 10, 27, tzinfo=UTC)


def line(metric: FundamentalMetric, value: str) -> FigureLine:
    figure = CompanyFigure(
        symbol="KO",
        metric=metric,
        fiscal_year=2025,
        period_end=date(2025, 12, 31),
        value=Decimal(value),
        currency="USD",
        concepts="test",
        source="SEC_EDGAR",
        filing_url="https://www.sec.gov/test",
    )
    return FigureLine(figure, None, None)


def sheet(*lines: FigureLine, status: RatiosStatus = RatiosStatus.COMPUTED) -> EquitySheet:
    return EquitySheet(
        2025,
        list(lines),
        False,
        PriceUsed(Decimal(10), "USD", QuoteSource.REAL_DELAYED, AT),
        None,
        EquityRatios(),
        status,
    )


COMPLETE = (
    line(FundamentalMetric.NET_INCOME, "100"),
    line(FundamentalMetric.DILUTED_EPS, "2"),
    line(FundamentalMetric.FINANCIAL_DEBT, "100"),
    line(FundamentalMetric.CASH, "50"),
)


def test_the_market_cap_is_the_price_times_the_shares_deduced() -> None:
    # 100 de résultat / 2 par action = 50 actions ; à 10 USD : 500 de capitalisation
    balance = _balance_of(sheet(*COMPLETE))

    assert balance is not None
    assert balance.market_cap == Decimal(500)
    assert balance.debt == Decimal(100)
    assert balance.cash == Decimal(50)


def test_a_missing_figure_gives_no_balance() -> None:
    assert _balance_of(sheet(*COMPLETE[:3])) is None


def test_a_loss_gives_no_share_count() -> None:
    losing = (*COMPLETE[:1], line(FundamentalMetric.DILUTED_EPS, "-2"), *COMPLETE[2:])

    assert _balance_of(sheet(*losing)) is None


def test_a_replayed_price_gives_no_balance() -> None:
    assert _balance_of(sheet(*COMPLETE, status=RatiosStatus.REPLAY)) is None
