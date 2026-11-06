"""Les stress tests, figés tels que montrés (table `stress_test_runs`)."""

import json
from dataclasses import asdict
from datetime import datetime
from typing import Any
from uuid import UUID

from sqlalchemy import Engine, text

from app.domain.stress_run import StressRun

MAX_LISTED = 50


class StressTestRepository:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    def insert(self, run: StressRun, owner_id: UUID, at: datetime) -> None:
        with self.engine.begin() as connection:
            connection.execute(
                text(
                    """
                    INSERT INTO stress_test_runs (id, owner_id, scenario, content, created_at)
                    VALUES (:id, :owner_id, :scenario, CAST(:content AS jsonb), :created_at)
                    """
                ),
                {
                    "id": run.id,
                    "owner_id": owner_id,
                    "scenario": run.scenario_code,
                    "content": json.dumps(asdict(run), default=str),
                    "created_at": at,
                },
            )

    def list_of(self, owner_id: UUID) -> list[dict[str, Any]]:
        query = text(
            """
            SELECT content FROM stress_test_runs WHERE owner_id = :owner_id
            ORDER BY created_at DESC LIMIT :limit
            """
        )
        with self.engine.connect() as connection:
            rows = connection.execute(query, {"owner_id": owner_id, "limit": MAX_LISTED})
            return [row[0] for row in rows]

    def find(self, run_id: UUID, owner_id: UUID) -> dict[str, Any] | None:
        query = text("SELECT content FROM stress_test_runs WHERE id = :id AND owner_id = :owner_id")
        with self.engine.connect() as connection:
            content: dict[str, Any] | None = connection.execute(
                query, {"id": run_id, "owner_id": owner_id}
            ).scalar_one_or_none()
        return content
