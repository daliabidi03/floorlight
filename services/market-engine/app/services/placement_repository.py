"""Les essais du test de niveau (EXT-249)."""

import json
from collections.abc import Mapping
from dataclasses import dataclass
from datetime import datetime
from uuid import UUID, uuid4

from sqlalchemy import Engine, text


@dataclass(frozen=True, slots=True)
class PlacementHistory:
    """Les essais d'un joueur : tous comptés pour le tirage, seuls ceux d'après sa dernière remise à
    zéro pour son départ et pour le délai."""

    attempts: int
    best_start_chapter: int | None
    last_taken_at: datetime | None


class PlacementRepository:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    def history_of(self, owner_id: UUID) -> PlacementHistory:
        query = text(
            """
            SELECT count(*) AS attempts,
                   max(start_chapter) FILTER (WHERE reset_at IS NULL) AS best_start_chapter,
                   max(taken_at) FILTER (WHERE reset_at IS NULL) AS last_taken_at
            FROM game_placements WHERE owner_id = :owner_id
            """
        )
        with self.engine.connect() as connection:
            row = connection.execute(query, {"owner_id": owner_id}).one()
        return PlacementHistory(int(row.attempts), row.best_start_chapter, row.last_taken_at)

    def insert(
        self,
        owner_id: UUID,
        attempt: int,
        start_chapter: int,
        correct_count: int,
        answers: Mapping[str, int | None],
        taken_at: datetime,
    ) -> bool:
        """Faux si cet essai est déjà enregistré (deux envois au même instant)."""
        with self.engine.begin() as connection:
            result = connection.execute(
                text(
                    """
                    INSERT INTO game_placements (id, owner_id, attempt, start_chapter,
                                                 correct_count, answers, taken_at)
                    VALUES (:id, :owner_id, :attempt, :start_chapter, :correct_count,
                            CAST(:answers AS jsonb), :taken_at)
                    ON CONFLICT (owner_id, attempt) DO NOTHING
                    """
                ),
                {
                    "id": uuid4(),
                    "owner_id": owner_id,
                    "attempt": attempt,
                    "start_chapter": start_chapter,
                    "correct_count": correct_count,
                    "answers": json.dumps(dict(answers)),
                    "taken_at": taken_at,
                },
            )
        return result.rowcount == 1
