"""Ce que l'agent a joué sur chaque crise (EXT-02) : une seule fois, pour tous les joueurs."""

import json
from datetime import datetime
from typing import Any

from sqlalchemy import Engine, text


class ScenarioDuelRepository:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    def find(self, code: str) -> dict[str, Any] | None:
        query = text("SELECT content FROM scenario_agent_plays WHERE code = :code")
        with self.engine.connect() as connection:
            row = connection.execute(query, {"code": code}).one_or_none()
        return None if row is None else dict(row[0])

    def insert(self, code: str, content: dict[str, Any], at: datetime) -> None:
        """Deux duels en même temps sur la même crise : le premier enregistré reste."""
        with self.engine.begin() as connection:
            connection.execute(
                text(
                    """
                    INSERT INTO scenario_agent_plays (code, content, computed_at)
                    VALUES (:code, CAST(:content AS jsonb), :at)
                    ON CONFLICT (code) DO NOTHING
                    """
                ),
                {"code": code, "content": json.dumps(content), "at": at},
            )
