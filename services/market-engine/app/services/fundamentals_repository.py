"""Comptes annuels enregistrés (table `company_fundamentals`)."""

from sqlalchemy import Engine, text

from app.domain.fundamentals import CompanyFigure, DividendBasis, FundamentalMetric


class FundamentalsRepository:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    def figures_of(self, symbol: str) -> list[CompanyFigure]:
        """Chiffres de la société, de l'exercice le plus récent au plus ancien."""
        query = text(
            """
            SELECT symbol, metric, fiscal_year, period_end, value, currency, concepts, source,
                   filing_url, dividend_basis
            FROM company_fundamentals
            WHERE symbol = :symbol
            ORDER BY fiscal_year DESC, metric
            """
        )
        with self.engine.connect() as connection:
            rows = connection.execute(query, {"symbol": symbol}).mappings().all()
        return [
            CompanyFigure(
                symbol=row["symbol"],
                metric=FundamentalMetric(row["metric"]),
                fiscal_year=row["fiscal_year"],
                period_end=row["period_end"],
                value=row["value"],
                currency=row["currency"],
                concepts=row["concepts"],
                source=row["source"],
                filing_url=row["filing_url"],
                dividend_basis=(
                    None if row["dividend_basis"] is None else DividendBasis(row["dividend_basis"])
                ),
            )
            for row in rows
        ]

    def replace(self, symbol: str, figures: list[CompanyFigure]) -> None:
        """Remplace, dans une seule transaction, tous les chiffres de la société."""
        with self.engine.begin() as connection:
            connection.execute(
                text("DELETE FROM company_fundamentals WHERE symbol = :symbol"), {"symbol": symbol}
            )
            if not figures:
                return
            connection.execute(
                text(
                    """
                    INSERT INTO company_fundamentals
                        (symbol, metric, fiscal_year, period_end, value, currency, concepts,
                         source, filing_url, dividend_basis)
                    VALUES (:symbol, :metric, :fiscal_year, :period_end, :value, :currency,
                            :concepts, :source, :filing_url, :dividend_basis)
                    """
                ),
                [
                    {
                        "symbol": figure.symbol,
                        "metric": figure.metric.value,
                        "fiscal_year": figure.fiscal_year,
                        "period_end": figure.period_end,
                        "value": figure.value,
                        "currency": figure.currency,
                        "concepts": figure.concepts,
                        "source": figure.source,
                        "filing_url": figure.filing_url,
                        "dividend_basis": (
                            None if figure.dividend_basis is None else figure.dividend_basis.value
                        ),
                    }
                    for figure in figures
                ],
            )
