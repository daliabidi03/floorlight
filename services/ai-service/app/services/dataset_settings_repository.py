"""Ce que l'administrateur a décidé pour chaque jeu de données (ADM-04, ADR-028 D14)."""

from datetime import datetime
from uuid import UUID

from sqlalchemy import Connection, Engine, text

from app.domain.ai_datasets import DatasetCode, DatasetSetting


class DatasetSettingsRepository:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    def all(self) -> dict[str, DatasetSetting]:
        with self.engine.connect() as connection:
            rows = (
                connection.execute(
                    text("SELECT code, is_used, reason, updated_at FROM dataset_settings")
                )
                .mappings()
                .all()
            )
        return {
            row["code"]: DatasetSetting(row["is_used"], row["reason"], row["updated_at"])
            for row in rows
        }

    def is_used(self, code: DatasetCode) -> bool:
        """Sans décision, un jeu est utilisé."""
        with self.engine.connect() as connection:
            used: bool | None = connection.execute(
                text("SELECT is_used FROM dataset_settings WHERE code = :code"), {"code": code}
            ).scalar_one_or_none()
        return used is not False

    def save(
        self,
        connection: Connection,
        code: DatasetCode,
        is_used: bool,
        reason: str,
        author: UUID,
        at: datetime,
    ) -> None:
        connection.execute(
            text(
                """
                INSERT INTO dataset_settings (code, is_used, reason, updated_by, updated_at)
                VALUES (:code, :is_used, :reason, :author, :at)
                ON CONFLICT (code) DO UPDATE
                SET is_used = :is_used, reason = :reason, updated_by = :author, updated_at = :at
                """
            ),
            {"code": code, "is_used": is_used, "reason": reason, "author": author, "at": at},
        )
