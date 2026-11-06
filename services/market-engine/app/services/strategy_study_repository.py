"""Les essais de réglage et les études de robustesse (EXT-14, EXT-15)."""

import json
from datetime import date, datetime
from typing import Any
from uuid import UUID

from sqlalchemy import Engine, text

STUDY_COLUMNS = "id, kind, name, content, created_at"


class StrategyStudyRepository:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    def record_trials(
        self,
        owner_id: UUID,
        symbol: str,
        period: tuple[date, date],
        template_id: str,
        settings: list[dict[str, float]],
        at: datetime,
    ) -> None:
        """Un même réglage ne compte qu'une fois : rejouer n'est pas essayer autre chose. Les
        valeurs sont écrites en décimaux : 60 et 60.0 sont le même réglage."""
        rows = [
            {
                "owner_id": owner_id,
                "symbol": symbol,
                "first_day": period[0],
                "last_day": period[1],
                "template_id": template_id,
                "parameters": json.dumps(
                    {name: float(value) for name, value in item.items()}, sort_keys=True
                ),
                "at": at,
            }
            for item in settings
        ]
        with self.engine.begin() as connection:
            connection.execute(
                text(
                    """
                    INSERT INTO tuning_trials
                        (owner_id, symbol, first_day, last_day, template_id, parameters, created_at)
                    VALUES (:owner_id, :symbol, :first_day, :last_day, :template_id, :parameters,
                            :at)
                    ON CONFLICT DO NOTHING
                    """
                ),
                rows,
            )

    def count_trials(
        self, owner_id: UUID, symbol: str, period: tuple[date, date], template_id: str
    ) -> int:
        query = text(
            """
            SELECT count(*) FROM tuning_trials
            WHERE owner_id = :owner_id AND symbol = :symbol AND first_day = :first_day
              AND last_day = :last_day AND template_id = :template_id
            """
        )
        parameters = {
            "owner_id": owner_id,
            "symbol": symbol,
            "first_day": period[0],
            "last_day": period[1],
            "template_id": template_id,
        }
        with self.engine.connect() as connection:
            return int(connection.execute(query, parameters).scalar_one())

    def insert(
        self,
        study_id: UUID,
        owner_id: UUID,
        kind: str,
        name: str,
        content: dict[str, Any],
        at: datetime,
    ) -> None:
        with self.engine.begin() as connection:
            connection.execute(
                text(
                    """
                    INSERT INTO strategy_studies (id, owner_id, kind, name, content, created_at)
                    VALUES (:id, :owner_id, :kind, :name, CAST(:content AS jsonb), :at)
                    """
                ),
                {
                    "id": study_id,
                    "owner_id": owner_id,
                    "kind": kind,
                    "name": name,
                    "content": json.dumps(content),
                    "at": at,
                },
            )

    def list_of(self, owner_id: UUID) -> list[dict[str, Any]]:
        query = text(
            f"SELECT {STUDY_COLUMNS} FROM strategy_studies "  # noqa: S608
            "WHERE owner_id = :owner_id ORDER BY created_at DESC"
        )
        with self.engine.connect() as connection:
            rows = connection.execute(query, {"owner_id": owner_id}).mappings().all()
        return [dict(row) for row in rows]

    def find(self, study_id: UUID, owner_id: UUID) -> dict[str, Any] | None:
        query = text(
            f"SELECT {STUDY_COLUMNS} FROM strategy_studies "  # noqa: S608
            "WHERE id = :id AND owner_id = :owner_id"
        )
        with self.engine.connect() as connection:
            row = (
                connection.execute(query, {"id": study_id, "owner_id": owner_id})
                .mappings()
                .one_or_none()
            )
        return None if row is None else dict(row)
