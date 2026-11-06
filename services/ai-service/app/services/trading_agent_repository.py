"""Les entraînements de l'agent, figés tels que montrés, et l'avis de l'utilisateur."""

import json
from dataclasses import asdict
from datetime import date, datetime
from typing import Any
from uuid import UUID

from sqlalchemy import Engine, text

from app.domain.trading_agent_run import AgentRun

MAX_RECENT_RUNS = 20


class TradingAgentRepository:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    def insert(self, run: AgentRun, owner_id: UUID, at: datetime) -> None:
        with self.engine.begin() as connection:
            connection.execute(
                text(
                    """
                    INSERT INTO agent_runs (id, owner_id, symbol, algorithm, content, created_at)
                    VALUES (:id, :owner_id, :symbol, :algorithm, CAST(:content AS jsonb),
                            :created_at)
                    """
                ),
                {
                    "id": run.id,
                    "owner_id": owner_id,
                    "symbol": run.symbol,
                    "algorithm": run.algorithm,
                    "content": json.dumps(asdict(run), default=str),
                    "created_at": at,
                },
            )

    def list_of(self, owner_id: UUID) -> list[dict[str, Any]]:
        """Les entraînements d'un utilisateur, du plus récent au plus ancien, sans leur journal."""
        query = text(
            """
            SELECT content - 'decisions' - 'curves' AS summary
            FROM agent_runs WHERE owner_id = :owner_id
            ORDER BY created_at DESC
            """
        )
        with self.engine.connect() as connection:
            return [row[0] for row in connection.execute(query, {"owner_id": owner_id})]

    def recent(self) -> list[dict[str, Any]]:
        """Les derniers entraînements de tous les comptes, pour « Modèles IA » (ADM-07)."""
        query = text(
            """
            SELECT content - 'decisions' - 'curves' AS summary
            FROM agent_runs ORDER BY created_at DESC LIMIT :limit
            """
        )
        with self.engine.connect() as connection:
            return [row[0] for row in connection.execute(query, {"limit": MAX_RECENT_RUNS})]

    def find(self, run_id: UUID, owner_id: UUID) -> dict[str, Any] | None:
        query = text("SELECT content FROM agent_runs WHERE id = :id AND owner_id = :owner_id")
        with self.engine.connect() as connection:
            content: dict[str, Any] | None = connection.execute(
                query, {"id": run_id, "owner_id": owner_id}
            ).scalar_one_or_none()
        return content

    def reviews_of(self, run_id: UUID) -> dict[str, str]:
        """L'avis donné sur chaque séance : la clé est la date, au format ISO."""
        query = text("SELECT day, verdict FROM agent_decision_reviews WHERE run_id = :run_id")
        with self.engine.connect() as connection:
            return {
                row.day.isoformat(): row.verdict
                for row in connection.execute(query, {"run_id": run_id})
            }

    def review(self, run_id: UUID, day: date, verdict: str, at: datetime) -> None:
        with self.engine.begin() as connection:
            connection.execute(
                text(
                    """
                    INSERT INTO agent_decision_reviews (run_id, day, verdict, reviewed_at)
                    VALUES (:run_id, :day, :verdict, :at)
                    ON CONFLICT (run_id, day) DO UPDATE
                    SET verdict = excluded.verdict, reviewed_at = excluded.reviewed_at
                    """
                ),
                {"run_id": run_id, "day": day, "verdict": verdict, "at": at},
            )
