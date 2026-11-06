"""Les modèles de tarification d'un analyste (table `pricing_models`)."""

import json
from datetime import datetime
from typing import Any
from uuid import UUID

from sqlalchemy import Engine, text


class PricingRepository:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    def insert(
        self,
        model_id: UUID,
        owner_id: UUID,
        name: str,
        algorithm: str,
        content: dict[str, Any],
        mlflow_run_id: str,
        at: datetime,
    ) -> None:
        with self.engine.begin() as connection:
            connection.execute(
                text(
                    """
                    INSERT INTO pricing_models
                        (id, owner_id, name, algorithm, content, mlflow_run_id, created_at)
                    VALUES (:id, :owner_id, :name, :algorithm, CAST(:content AS jsonb),
                            :mlflow_run_id, :at)
                    """
                ),
                {
                    "id": model_id,
                    "owner_id": owner_id,
                    "name": name,
                    "algorithm": algorithm,
                    "content": json.dumps(content),
                    "mlflow_run_id": mlflow_run_id,
                    "at": at,
                },
            )

    def list_of(self, owner_id: UUID) -> list[dict[str, Any]]:
        query = text(
            "SELECT id, name, algorithm, content, mlflow_run_id, created_at FROM pricing_models "
            "WHERE owner_id = :owner_id ORDER BY created_at DESC"
        )
        with self.engine.connect() as connection:
            rows = connection.execute(query, {"owner_id": owner_id}).mappings().all()
        return [dict(row) for row in rows]

    def find(self, model_id: UUID, owner_id: UUID) -> dict[str, Any] | None:
        query = text(
            "SELECT id, name, algorithm, content, mlflow_run_id, created_at FROM pricing_models "
            "WHERE id = :id AND owner_id = :owner_id"
        )
        with self.engine.connect() as connection:
            row = (
                connection.execute(query, {"id": model_id, "owner_id": owner_id})
                .mappings()
                .one_or_none()
            )
        return None if row is None else dict(row)
