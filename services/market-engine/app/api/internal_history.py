"""Historique réel lu par core-api pour rejouer ses clients de démonstration (ADR-017)."""

from collections.abc import Callable
from datetime import date, datetime
from typing import Annotated

from fastapi import APIRouter, Depends, Query

from app.api.dependencies import Candles, HistoryCoverage, RealHistories, get_clock
from app.schemas.history_coverage import SourceCoverageResponse, to_coverage_response
from app.schemas.real_history import RealHistoryResponse, to_real_history_response
from app.schemas.training_history import TrainingHistoryResponse, to_training_history_response
from app.services.errors import RuleViolationError

router = APIRouter(tags=["Interne"])

# Un an et demi au plus : le générateur rejoue 6 mois ; au-delà, une seule réponse serait lourde
MAX_PERIOD_DAYS = 550
# Clôtures pour l'entraînement des modèles d'ai-service (ADR-028 D3) : 5 ans par défaut, 10 au plus
DEFAULT_TRAINING_SESSIONS = 1260
# Toute la profondeur de la base : le duel relit les années d'avant 2008 (EXT-02)
MAX_TRAINING_SESSIONS = 6000


@router.get(
    "/history/real-daily",
    operation_id="readRealDailyHistory",
    summary="Séances réelles des instruments négociables bien couverts sur une période",
    response_model=RealHistoryResponse,
)
def read_real_daily_history(
    histories: RealHistories,
    first_day: Annotated[date, Query(alias="from")],
    last_day: Annotated[date, Query(alias="to")],
) -> RealHistoryResponse:
    if last_day < first_day or (last_day - first_day).days > MAX_PERIOD_DAYS:
        raise RuleViolationError(
            "INVALID_PERIOD",
            f"La période va du plus ancien au plus récent, {MAX_PERIOD_DAYS} jours au plus.",
        )
    return to_real_history_response(histories.daily_between(first_day, last_day))


@router.get(
    "/history/daily-closes/{symbol}",
    operation_id="readTrainingHistory",
    summary="Clôtures quotidiennes d'un instrument pour entraîner un modèle, source de chaque jour",
    response_model=TrainingHistoryResponse,
)
def read_training_history(
    symbol: str,
    candles: Candles,
    clock: Annotated[Callable[[], datetime], Depends(get_clock)],
    sessions: Annotated[int, Query(ge=2, le=MAX_TRAINING_SESSIONS)] = DEFAULT_TRAINING_SESSIONS,
) -> TrainingHistoryResponse:
    today = clock().date()
    return to_training_history_response(candles.training_history(symbol, sessions, today))


@router.get(
    "/history/coverage",
    operation_id="readHistoryCoverage",
    summary="Ce que couvre l'historique quotidien, source par source",
    response_model=list[SourceCoverageResponse],
)
def read_history_coverage(coverage: HistoryCoverage) -> list[SourceCoverageResponse]:
    return to_coverage_response(coverage.by_source())
