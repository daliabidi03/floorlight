"""Les études actuarielles : provisionnement et ruine (table `actuarial_studies`)."""

import json
from datetime import datetime
from typing import Any
from uuid import UUID

from sqlalchemy import Engine, text

COLUMNS = "id, kind, name, content, created_at"


class StudyRepository:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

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
                    INSERT INTO actuarial_studies (id, owner_id, kind, name, content, created_at)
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

    def list_of(self, owner_id: UUID, kind: str) -> list[dict[str, Any]]:
        query = text(
            f"SELECT {COLUMNS} FROM actuarial_studies "  # noqa: S608
            "WHERE owner_id = :owner_id AND kind = :kind ORDER BY created_at DESC"
        )
        with self.engine.connect() as connection:
            rows = connection.execute(query, {"owner_id": owner_id, "kind": kind}).mappings().all()
        return [dict(row) for row in rows]

    def find(self, study_id: UUID, owner_id: UUID, kind: str) -> dict[str, Any] | None:
        query = text(
            f"SELECT {COLUMNS} FROM actuarial_studies "  # noqa: S608
            "WHERE id = :id AND owner_id = :owner_id AND kind = :kind"
        )
        with self.engine.connect() as connection:
            row = (
                connection.execute(query, {"id": study_id, "owner_id": owner_id, "kind": kind})
                .mappings()
                .one_or_none()
            )
        return None if row is None else dict(row)
