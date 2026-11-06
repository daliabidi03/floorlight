"""Ce que couvre l'historique quotidien, source par source (ADM-04, ADR-028 D14)."""

from dataclasses import dataclass
from datetime import date, datetime

from app.services.candle_repository import CandleRepository, HistoryRange
from app.services.data_source_repository import DataSource, DataSourceRepository


@dataclass(frozen=True, slots=True)
class SourceCoverage:
    """Les historiques dont une source est la source principale."""

    source: DataSource
    instruments: int
    sessions: int
    first_day: date
    last_day: date
    updated_at: datetime | None


def _coverage_of(source: DataSource, ranges: list[HistoryRange]) -> SourceCoverage:
    updates = [item.updated_at for item in ranges if item.updated_at is not None]
    return SourceCoverage(
        source=source,
        instruments=len(ranges),
        sessions=sum(item.sessions for item in ranges),
        first_day=min(item.first_day for item in ranges),
        last_day=max(item.last_day for item in ranges),
        updated_at=max(updates, default=None),
    )


class HistoryCoverageService:
    def __init__(self, candles: CandleRepository, sources: DataSourceRepository) -> None:
        self.candles = candles
        self.sources = sources

    def by_source(self) -> list[SourceCoverage]:
        """De la source qui couvre le plus de séances à celle qui en couvre le moins."""
        grouped: dict[str, list[HistoryRange]] = {}
        for item in self.candles.history_ranges().values():
            grouped.setdefault(item.source, []).append(item)
        coverage = [
            _coverage_of(source, grouped[source.code]) for source in self.sources.find_all(grouped)
        ]
        return sorted(coverage, key=lambda item: item.sessions, reverse=True)
