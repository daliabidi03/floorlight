"""Couverture de l'historique, lue par « Données IA » d'ai-service (ADM-04)."""

from datetime import date, datetime

from pydantic import Field

from app.schemas.candles import DataSourceResponse, to_source_response
from app.schemas.catalogue import CamelModel
from app.services.history_coverage_service import SourceCoverage


class SourceCoverageResponse(CamelModel):
    source: DataSourceResponse
    instruments: int = Field(description="Instruments dont c'est la source principale")
    sessions: int = Field(description="Séances quotidiennes de ces instruments")
    first_day: date
    last_day: date
    updated_at: datetime | None


def to_coverage_response(coverage: list[SourceCoverage]) -> list[SourceCoverageResponse]:
    return [
        SourceCoverageResponse(
            source=to_source_response(item.source),
            instruments=item.instruments,
            sessions=item.sessions,
            first_day=item.first_day,
            last_day=item.last_day,
            updated_at=item.updated_at,
        )
        for item in coverage
    ]
