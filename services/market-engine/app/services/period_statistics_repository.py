"""Mesures de période des instruments (ADR-022, F-MKT-19 à F-MKT-22), écrites d'un bloc par le
fil des prix et lues par le résumé des marchés."""

import json
from collections.abc import Sequence
from dataclasses import dataclass, field
from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import Engine, text

from app.domain.market_overview import OverviewPeriod, PeriodStatistics


@dataclass(frozen=True, slots=True)
class StoredStatistics:
    symbol: str
    statistics: PeriodStatistics
    has_synthetic_history: bool
    computed_at: datetime
    # Courbe miniature de la période : (séance, clôture), au plus 60 points
    points: list[tuple[date, float]] = field(default_factory=list)


class PeriodStatisticsRepository:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    def replace(self, rows: Sequence[StoredStatistics]) -> None:
        """Remplace les mesures des instruments donnés, dans une transaction : une lecture voit
        toujours un relevé entier, jamais une moitié."""
        if not rows:
            return
        with self.engine.begin() as connection:
            connection.execute(
                text("DELETE FROM period_statistics WHERE symbol = ANY(:symbols)"),
                {"symbols": sorted({row.symbol for row in rows})},
            )
            connection.execute(
                text(
                    """
                    INSERT INTO period_statistics (
                        symbol, period, start_day, start_close, end_day, end_close, volatility,
                        relative_volume, is_shorter_than_period, has_synthetic_history, points,
                        computed_at)
                    VALUES (
                        :symbol, :period, :start_day, :start_close, :end_day, :end_close,
                        :volatility, :relative_volume, :is_shorter_than_period,
                        :has_synthetic_history, CAST(:points AS jsonb), :computed_at)
                    """
                ),
                [
                    {
                        "symbol": row.symbol,
                        "period": row.statistics.period.value,
                        "start_day": row.statistics.start_day,
                        "start_close": Decimal(str(row.statistics.start_close)),
                        "end_day": row.statistics.end_day,
                        "end_close": Decimal(str(row.statistics.end_close)),
                        "volatility": row.statistics.volatility,
                        "relative_volume": row.statistics.relative_volume,
                        "is_shorter_than_period": row.statistics.is_shorter_than_period,
                        "has_synthetic_history": row.has_synthetic_history,
                        "points": json.dumps(
                            [[day.isoformat(), close] for day, close in row.points]
                        ),
                        "computed_at": row.computed_at,
                    }
                    for row in rows
                ],
            )

    def of_period(self, period: OverviewPeriod) -> dict[str, StoredStatistics]:
        """Les mesures d'une période, par symbole."""
        query = text(
            """
            SELECT symbol, period, start_day, start_close, end_day, end_close, volatility,
                   relative_volume, is_shorter_than_period, has_synthetic_history, points,
                   computed_at
            FROM period_statistics WHERE period = :period
            """
        )
        with self.engine.connect() as connection:
            rows = connection.execute(query, {"period": period.value}).mappings().all()
        return {
            row["symbol"]: StoredStatistics(
                symbol=row["symbol"],
                statistics=PeriodStatistics(
                    period=OverviewPeriod(row["period"]),
                    start_day=row["start_day"],
                    start_close=float(row["start_close"]),
                    end_day=row["end_day"],
                    end_close=float(row["end_close"]),
                    change_ratio=float(row["end_close"]) / float(row["start_close"]) - 1,
                    volatility=row["volatility"],
                    relative_volume=row["relative_volume"],
                    is_shorter_than_period=row["is_shorter_than_period"],
                ),
                has_synthetic_history=row["has_synthetic_history"],
                computed_at=row["computed_at"],
                points=[(date.fromisoformat(day), float(close)) for day, close in row["points"]],
            )
            for row in rows
        }

    def last_computed_at(self) -> datetime | None:
        with self.engine.connect() as connection:
            value: datetime | None = connection.execute(
                text("SELECT max(computed_at) FROM period_statistics")
            ).scalar()
        return value
