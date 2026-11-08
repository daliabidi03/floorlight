"""Les modèles d'un analyste : tarification (`pricing_models`) et sinistralité (`claim_models`)."""

import json
from datetime import datetime
from typing import Any
from uuid import UUID

from sqlalchemy import Engine, text

COLUMNS = "id, name, algorithm, content, mlflow_run_id, created_at"


class PricingRepository:
    TABLE = "pricing_models"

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
                    f"""
                    INSERT INTO {self.TABLE}
                        (id, owner_id, name, algorithm, content, mlflow_run_id, created_at)
                    VALUES (:id, :owner_id, :name, :algorithm, CAST(:content AS jsonb),
                            :mlflow_run_id, :at)
                    """  # noqa: S608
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
            f"SELECT {COLUMNS} FROM {self.TABLE} "  # noqa: S608
            "WHERE owner_id = :owner_id ORDER BY created_at DESC"
        )
        with self.engine.connect() as connection:
            rows = connection.execute(query, {"owner_id": owner_id}).mappings().all()
        return [dict(row) for row in rows]

    def latest_recipes(self, limit: int) -> list[tuple[str, tuple[str, ...], int]]:
        """Algorithme, variables et graine des derniers modèles, tous auteurs, sans doublon."""
        query = text(
            f"""
            SELECT algorithm, content -> 'variables' AS variables,
                   (content ->> 'seed')::int AS seed, max(created_at) AS latest
            FROM {self.TABLE}
            GROUP BY algorithm, content -> 'variables', (content ->> 'seed')::int
            ORDER BY latest DESC LIMIT :limit
            """  # noqa: S608
        )
        with self.engine.connect() as connection:
            rows = connection.execute(query, {"limit": limit}).mappings().all()
        return [(row["algorithm"], tuple(row["variables"]), row["seed"]) for row in rows]

    def find(self, model_id: UUID, owner_id: UUID) -> dict[str, Any] | None:
        query = text(
            f"SELECT {COLUMNS} FROM {self.TABLE} "  # noqa: S608
            "WHERE id = :id AND owner_id = :owner_id"
        )
        with self.engine.connect() as connection:
            row = (
                connection.execute(query, {"id": model_id, "owner_id": owner_id})
                .mappings()
                .one_or_none()
            )
        return None if row is None else dict(row)


class ClaimModelRepository(PricingRepository):
    TABLE = "claim_models"
