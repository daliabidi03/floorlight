"""Les stress tests publiés (table `published_stress_tests`, EXT-138)."""

from dataclasses import dataclass
from datetime import datetime
from typing import Any
from uuid import UUID

from sqlalchemy import Connection, Engine, text

MAX_LISTED = 50


@dataclass(frozen=True)
class Publication:
    run_id: UUID
    title: str
    note: str
    published_at: datetime
    content: dict[str, Any]


class PublicationRepository:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    def publish(
        self,
        connection: Connection,
        run_id: UUID,
        author_id: UUID,
        title: str,
        note: str,
        at: datetime,
    ) -> None:
        """Publier, ou republier avec un nouveau titre : une seule ligne par test."""
        connection.execute(
            text(
                """
                INSERT INTO published_stress_tests (run_id, published_by, title, note, published_at)
                VALUES (:run_id, :author_id, :title, :note, :at)
                ON CONFLICT (run_id) DO UPDATE
                SET title = EXCLUDED.title, note = EXCLUDED.note,
                    published_at = EXCLUDED.published_at
                """
            ),
            {"run_id": run_id, "author_id": author_id, "title": title, "note": note, "at": at},
        )

    def withdraw(self, connection: Connection, run_id: UUID, author_id: UUID) -> bool:
        deleted = connection.execute(
            text(
                """
                DELETE FROM published_stress_tests
                WHERE run_id = :run_id AND published_by = :author_id
                """
            ),
            {"run_id": run_id, "author_id": author_id},
        )
        return deleted.rowcount > 0

    def published(self) -> list[Publication]:
        query = text(
            """
            SELECT p.run_id, p.title, p.note, p.published_at, r.content
            FROM published_stress_tests p JOIN stress_test_runs r ON r.id = p.run_id
            ORDER BY p.published_at DESC LIMIT :limit
            """
        )
        with self.engine.connect() as connection:
            rows = connection.execute(query, {"limit": MAX_LISTED})
            return [Publication(row[0], row[1], row[2], row[3], row[4]) for row in rows]

    def find(self, run_id: UUID) -> Publication | None:
        query = text(
            """
            SELECT p.run_id, p.title, p.note, p.published_at, r.content
            FROM published_stress_tests p JOIN stress_test_runs r ON r.id = p.run_id
            WHERE p.run_id = :run_id
            """
        )
        with self.engine.connect() as connection:
            row = connection.execute(query, {"run_id": run_id}).one_or_none()
        return None if row is None else Publication(row[0], row[1], row[2], row[3], row[4])

    def published_ids_of(self, author_id: UUID) -> set[UUID]:
        query = text("SELECT run_id FROM published_stress_tests WHERE published_by = :author_id")
        with self.engine.connect() as connection:
            return {row[0] for row in connection.execute(query, {"author_id": author_id})}
