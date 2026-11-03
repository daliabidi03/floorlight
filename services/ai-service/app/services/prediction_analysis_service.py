"""« Mes analyses » (UI-09) : garder une prédiction telle qu'affichée, la retrouver plus tard."""

from collections.abc import Callable
from datetime import datetime
from typing import Any
from uuid import UUID, uuid4

from app.services.errors import NotFoundError
from app.services.prediction_analysis_repository import (
    PredictionAnalysis,
    PredictionAnalysisRepository,
)


class PredictionAnalysisService:
    def __init__(
        self, analyses: PredictionAnalysisRepository, clock: Callable[[], datetime]
    ) -> None:
        self.analyses = analyses
        self.clock = clock

    def keep(
        self, owner_id: UUID, symbol: str, model_id: UUID, shown: dict[str, Any]
    ) -> PredictionAnalysis:
        """`shown` : la prédiction dans la forme de l'API, rouverte plus tard sans recalcul."""
        analysis = PredictionAnalysis(
            id=uuid4(),
            owner_id=owner_id,
            symbol=symbol,
            model_id=model_id,
            prediction=shown,
            created_at=self.clock(),
        )
        self.analyses.add(analysis)
        return analysis

    def of_owner(self, owner_id: UUID) -> list[PredictionAnalysis]:
        return self.analyses.of_owner(owner_id)

    def find(self, owner_id: UUID, analysis_id: UUID) -> PredictionAnalysis:
        analysis = self.analyses.find(owner_id, analysis_id)
        if analysis is None:
            raise NotFoundError(
                "ANALYSIS_NOT_FOUND", "Aucune prédiction gardée de ce nom parmi les vôtres."
            )
        return analysis
