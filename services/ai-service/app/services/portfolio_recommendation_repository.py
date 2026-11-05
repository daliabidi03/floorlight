"""Les recommandations, figées telles que montrées (table `portfolio_recommendations`)."""

import json
from dataclasses import asdict
from datetime import datetime
from typing import Any
from uuid import UUID

from sqlalchemy import Engine, text

from app.domain.portfolio_recommendation import Recommendation


class PortfolioRecommendationRepository:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    def insert(self, recommendation: Recommendation, owner_id: UUID, at: datetime) -> None:
        content = json.dumps(asdict(recommendation), default=str)
        with self.engine.begin() as connection:
            connection.execute(
                text(
                    """
                    INSERT INTO portfolio_recommendations
                        (id, portfolio_id, owner_id, content, created_at)
                    VALUES (:id, :portfolio_id, :owner_id, CAST(:content AS jsonb), :created_at)
                    """
                ),
                {
                    "id": recommendation.id,
                    "portfolio_id": recommendation.portfolio_id,
                    "owner_id": owner_id,
                    "content": content,
                    "created_at": at,
                },
            )

    def latest(self, portfolio_id: UUID, owner_id: UUID) -> dict[str, Any] | None:
        with self.engine.connect() as connection:
            content: dict[str, Any] | None = connection.execute(
                text(
                    """
                    SELECT content FROM portfolio_recommendations
                    WHERE portfolio_id = :portfolio_id AND owner_id = :owner_id
                    ORDER BY created_at DESC LIMIT 1
                    """
                ),
                {"portfolio_id": portfolio_id, "owner_id": owner_id},
            ).scalar_one_or_none()
        return content
