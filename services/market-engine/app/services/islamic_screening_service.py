"""Filtrer les positions d'un portefeuille (EXT-05, ADR-040 D9).

Le bilan vient des rapports annuels déjà importés, le cours de la cotation : la capitalisation est
calculée à partir d'eux, et dite comme telle. Le nombre d'actions se déduit du résultat net et du
bénéfice dilué par action de la même année.
"""

from dataclasses import dataclass
from decimal import Decimal

from sqlalchemy import Connection, Engine, text

from app.domain.fundamentals import FundamentalMetric, convert
from app.domain.islamic_screening import (
    CompanyBalance,
    Screening,
    ScreeningThresholds,
    Verdict,
    screen,
)
from app.services.audit_outbox import Author, record_action
from app.services.catalogue_repository import CatalogueRepository
from app.services.errors import NotFoundError
from app.services.fundamentals_service import (
    EquitySheet,
    FundamentalsService,
    RatiosStatus,
)

CHANGED = "ISLAMIC_SCREENING_CHANGED"
AUDIT_TARGET = ("ISLAMIC_SCREENING", "settings")


@dataclass(frozen=True, slots=True)
class ScreenedInstrument:
    symbol: str
    name: str
    screening: Screening
    fiscal_year: int | None


class IslamicScreeningService:
    def __init__(
        self, engine: Engine, catalogue: CatalogueRepository, fundamentals: FundamentalsService
    ) -> None:
        self.engine = engine
        self.catalogue = catalogue
        self.fundamentals = fundamentals

    def thresholds(self) -> ScreeningThresholds:
        with self.engine.connect() as connection:
            return _read_thresholds(connection)

    def change_thresholds(self, thresholds: ScreeningThresholds, author: Author) -> None:
        with self.engine.begin() as connection:
            before = _read_thresholds(connection)
            connection.execute(
                text(
                    """
                    UPDATE islamic_screening_settings
                    SET max_debt_share = :debt, max_cash_share = :cash,
                        max_non_compliant_revenue_share = :revenue,
                        updated_at = :at, updated_by = :by
                    """
                ),
                {
                    "debt": thresholds.max_debt_share,
                    "cash": thresholds.max_cash_share,
                    "revenue": thresholds.max_non_compliant_revenue_share,
                    "at": author.now,
                    "by": author.user.user_id,
                },
            )
            record_action(
                connection,
                author,
                CHANGED,
                AUDIT_TARGET,
                {
                    "before": _audit_text(before),
                    "after": _audit_text(thresholds),
                },
            )

    def screen_all(self, symbols: list[str]) -> list[ScreenedInstrument]:
        thresholds = self.thresholds()
        return [self._screened(symbol, thresholds) for symbol in symbols]

    def _screened(self, symbol: str, thresholds: ScreeningThresholds) -> ScreenedInstrument:
        instrument = self.catalogue.find_instrument(symbol)
        if instrument is None:
            raise NotFoundError("INSTRUMENT_NOT_FOUND", f"{symbol} n'est pas au catalogue.")
        sheet = self.fundamentals.sheet(symbol)
        equity = sheet.equity
        return ScreenedInstrument(
            symbol,
            instrument.name,
            Screening(
                Verdict.NOT_ASSESSED, "Un ETF est un fonds : le filtre porte sur une société."
            )
            if instrument.is_etf
            else screen(instrument.asset_class, instrument.sector, _balance_of(equity), thresholds),
            None if equity is None else equity.fiscal_year,
        )


def _audit_text(thresholds: ScreeningThresholds) -> str:
    return (
        f"{thresholds.max_debt_share} / {thresholds.max_cash_share} "
        f"/ {thresholds.max_non_compliant_revenue_share}"
    )


def _read_thresholds(connection: Connection) -> ScreeningThresholds:
    row = connection.execute(
        text(
            """
            SELECT max_debt_share, max_cash_share, max_non_compliant_revenue_share
            FROM islamic_screening_settings
            """
        )
    ).one()
    return ScreeningThresholds(
        row.max_debt_share, row.max_cash_share, row.max_non_compliant_revenue_share
    )


def _balance_of(equity: EquitySheet | None) -> CompanyBalance | None:
    """Dette, liquidités et capitalisation dans la devise du rapport ; rien s'il manque un chiffre.

    Capitalisation = cours x (résultat net / bénéfice dilué par action).
    """
    if equity is None or equity.ratios_status is not RatiosStatus.COMPUTED or equity.price is None:
        return None
    figures = {line.figure.metric: line.figure for line in equity.lines}
    debt = figures.get(FundamentalMetric.FINANCIAL_DEBT)
    cash = figures.get(FundamentalMetric.CASH)
    income = figures.get(FundamentalMetric.NET_INCOME)
    earnings = figures.get(FundamentalMetric.DILUTED_EPS)
    if debt is None or cash is None or income is None or earnings is None or earnings.value <= 0:
        return None
    price = _price_in(earnings.currency, equity)
    shares: Decimal = income.value / earnings.value
    return CompanyBalance(debt.value, cash.value, price * shares)


def _price_in(currency: str, equity: EquitySheet) -> Decimal:
    price = equity.price
    if price is None:
        raise ValueError("un bilan évalué a un cours")
    if price.currency == currency or equity.conversion is None:
        return price.value
    return convert(price.value, price.currency, currency, equity.conversion.rate)
