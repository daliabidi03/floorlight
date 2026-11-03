"""Prédictions gardées dans « Mes analyses » (UI-09) : rouvertes telles qu'elles étaient."""

import json
from dataclasses import dataclass
from datetime import datetime
from typing import Any
from uuid import UUID

from sqlalchemy import Engine, text


@dataclass(frozen=True)
class PredictionAnalysis:
    id: UUID
    owner_id: UUID
    symbol: str
    model_id: UUID
    # La prédiction affichée, dans la forme de l'API (valeur, intervalle, explication, mesures)
    prediction: dict[str, Any]
    created_at: datetime


class PredictionAnalysisRepository:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    def add(self, analysis: PredictionAnalysis) -> None:
        with self.engine.begin() as connection:
            connection.execute(
                text(
                    """
                    INSERT INTO prediction_analyses (id, owner_id, symbol, model_id, prediction,
                                                     created_at)
                    VALUES (:id, :owner_id, :symbol, :model_id, CAST(:prediction AS jsonb),
                            :created_at)
                    """
                ),
                {
                    "id": analysis.id,
                    "owner_id": analysis.owner_id,
                    "symbol": analysis.symbol,
                    "model_id": analysis.model_id,
                    "prediction": json.dumps(analysis.prediction, ensure_ascii=False),
                    "created_at": analysis.created_at,
                },
            )

    def of_owner(self, owner_id: UUID) -> list[PredictionAnalysis]:
        """Les prédictions gardées par l'utilisateur, de la plus récente à la plus ancienne."""
        with self.engine.connect() as connection:
            rows = (
                connection.execute(
                    text(
                        """
                        SELECT id, owner_id, symbol, model_id, prediction, created_at
                        FROM prediction_analyses WHERE owner_id = :owner
                        ORDER BY created_at DESC
                        """
                    ),
                    {"owner": owner_id},
                )
                .mappings()
                .all()
            )
        return [PredictionAnalysis(**row) for row in rows]

    def find(self, owner_id: UUID, analysis_id: UUID) -> PredictionAnalysis | None:
        """Seul son propriétaire la voit : pour tout autre, elle n'existe pas."""
        with self.engine.connect() as connection:
            row = (
                connection.execute(
                    text(
                        """
                        SELECT id, owner_id, symbol, model_id, prediction, created_at
                        FROM prediction_analyses WHERE id = :id AND owner_id = :owner
                        """
                    ),
                    {"id": analysis_id, "owner": owner_id},
                )
                .mappings()
                .first()
            )
        return None if row is None else PredictionAnalysis(**row)
