"""Les échanges de la robustesse des stratégies (EXT-14, EXT-15)."""

from datetime import date, datetime
from decimal import Decimal
from typing import Any
from uuid import UUID

from pydantic import Field

from app.schemas.candles import DataSourceResponse, to_source_response
from app.schemas.catalogue import CamelModel
from app.services.data_source_repository import DataSource

DISCLAIMER = "Simulation éducative — pas un conseil en investissement."
TUNING_METHOD = (
    "Les réglages sont essayés sur les premiers 80 % de la période ; le meilleur est ensuite joué "
    "une seule fois sur les 20 % restants. Chaque réglage essayé sur cet instrument et cette "
    "période est compté : plus il y en a, plus le Sharpe dégonflé est sévère."
)
PATHS_METHOD = (
    "La stratégie est rejouée sur 200 historiques faits de blocs de 20 séances réelles tirés au "
    "hasard, avec le même modèle d'exécution que le backtest. Ces chemins sont synthétiques : ils "
    "montrent ce qui aurait pu arriver, pas ce qui est arrivé."
)


class TuningRequest(CamelModel):
    symbol: str = Field(max_length=20)
    first_day: date
    last_day: date
    initial_capital: Decimal = Field(gt=0, decimal_places=2)
    template_id: str = Field(max_length=60)


class PathsRequest(CamelModel):
    backtest_id: UUID
    strategy_key: str = Field(max_length=10)


class SampleResponse(CamelModel):
    sessions: int
    total_return: float
    sharpe: float | None
    max_drawdown: float


class TrialResponse(CamelModel):
    parameters: dict[str, float]
    annual_sharpe: float


class TuningStudyResponse(CamelModel):
    id: UUID
    created_at: datetime
    symbol: str
    currency: str
    template_id: str
    strategy_name: str
    first_day: date
    split_day: date
    last_day: date
    sources: list[DataSourceResponse]
    is_synthetic: bool
    trials_in_study: int
    total_trials: int
    best_parameters: dict[str, float]
    parameter_labels: dict[str, str] = Field(description="Le nom français de chaque réglage")
    seen: SampleResponse
    unseen: SampleResponse
    deflated_sharpe: float | None
    warning: str | None
    trials: list[TrialResponse]
    method: str = TUNING_METHOD
    disclaimer: str = DISCLAIMER


class HistogramBarResponse(CamelModel):
    low: float
    high: float
    share: float


class PathsStudyResponse(CamelModel):
    id: UUID
    created_at: datetime
    symbol: str
    currency: str
    strategy_name: str
    paths: int
    seed: int
    days: list[date]
    sources: list[DataSourceResponse]
    low: list[float]
    median: list[float]
    high: list[float]
    actual: list[float]
    returns: list[HistogramBarResponse]
    drawdowns: list[HistogramBarResponse]
    actual_return: float
    actual_rank: float
    sentence: str
    method: str = PATHS_METHOD
    disclaimer: str = DISCLAIMER


class StudySummaryResponse(CamelModel):
    id: UUID
    kind: str
    name: str
    created_at: datetime


def source_codes_of(row: dict[str, Any]) -> list[str]:
    return list(row["content"]["sources"])


def _fields_of(row: dict[str, Any], sources: list[DataSource]) -> dict[str, Any]:
    fields: dict[str, Any] = dict(row["content"])
    fields["id"] = row["id"]
    fields["created_at"] = row["created_at"]
    fields["sources"] = [to_source_response(source) for source in sources]
    return fields


def to_tuning(row: dict[str, Any], sources: list[DataSource]) -> TuningStudyResponse:
    return TuningStudyResponse(**_fields_of(row, sources))


def to_paths(row: dict[str, Any], sources: list[DataSource]) -> PathsStudyResponse:
    return PathsStudyResponse(**_fields_of(row, sources))


def to_summary(row: dict[str, Any]) -> StudySummaryResponse:
    return StudySummaryResponse(
        id=row["id"], kind=row["kind"], name=row["name"], created_at=row["created_at"]
    )
