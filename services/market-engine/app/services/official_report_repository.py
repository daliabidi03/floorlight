"""Chiffres hebdomadaires des rapports officiels (table `official_reports`, ADR-014 D5)."""

from dataclasses import dataclass
from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import Engine, text


@dataclass(frozen=True, slots=True)
class OfficialReport:
    """Un chiffre d'un rapport officiel, à la fin d'une période, et celui de la période d'avant."""

    report: str
    period_end: date
    value: Decimal
    unit: str
    previous_period_end: date | None
    previous_value: Decimal | None
    source: str
    retrieved_at: datetime


class OfficialReportRepository:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    def save(self, report: OfficialReport) -> None:
        """Enregistre le chiffre d'une période ; relu une autre heure, il est mis à jour."""
        with self.engine.begin() as connection:
            connection.execute(
                text(
                    """
                    INSERT INTO official_reports (report, period_end, value, unit,
                        previous_period_end, previous_value, source, retrieved_at)
                    VALUES (:report, :period_end, :value, :unit, :previous_period_end,
                        :previous_value, :source, :retrieved_at)
                    ON CONFLICT (report, period_end) DO UPDATE SET
                        value = EXCLUDED.value,
                        unit = EXCLUDED.unit,
                        previous_period_end = EXCLUDED.previous_period_end,
                        previous_value = EXCLUDED.previous_value,
                        source = EXCLUDED.source,
                        retrieved_at = EXCLUDED.retrieved_at
                    """
                ),
                {
                    "report": report.report,
                    "period_end": report.period_end,
                    "value": report.value,
                    "unit": report.unit,
                    "previous_period_end": report.previous_period_end,
                    "previous_value": report.previous_value,
                    "source": report.source,
                    "retrieved_at": report.retrieved_at,
                },
            )

    def latest(self, report: str) -> OfficialReport | None:
        """Le dernier chiffre publié d'un rapport ; aucun s'il n'a jamais été relevé."""
        with self.engine.connect() as connection:
            row = (
                connection.execute(
                    text(
                        """
                        SELECT report, period_end, value, unit, previous_period_end,
                            previous_value, source, retrieved_at
                        FROM official_reports
                        WHERE report = :report
                        ORDER BY period_end DESC
                        LIMIT 1
                        """
                    ),
                    {"report": report},
                )
                .mappings()
                .first()
            )
        if row is None:
            return None
        return OfficialReport(**row)
