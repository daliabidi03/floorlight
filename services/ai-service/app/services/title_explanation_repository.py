"""Les explications des titres, gardées une fois calculées (table `article_explanations`)."""

import json
from dataclasses import asdict
from datetime import datetime
from typing import Any
from uuid import UUID, uuid4

from sqlalchemy import Engine, text

from app.domain.title_explanation import TitleExplanation

# Les mots qui pèsent le plus sur les titres déjà expliqués
MAX_IMPORTANT_WORDS = 8


class TitleExplanationRepository:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    def find(self, article_id: int) -> dict[str, Any] | None:
        query = text("SELECT content FROM article_explanations WHERE article_id = :id")
        with self.engine.connect() as connection:
            content: dict[str, Any] | None = connection.execute(
                query, {"id": article_id}
            ).scalar_one_or_none()
        return content

    def save(self, article_id: int, explanation: TitleExplanation, at: datetime) -> UUID:
        """Deux demandes pour un même titre ne font qu'une ligne : la première reste."""
        explanation_id = uuid4()
        with self.engine.begin() as connection:
            kept: UUID | None = connection.execute(
                text(
                    """
                    INSERT INTO article_explanations (id, article_id, content, created_at)
                    VALUES (:id, :article_id, CAST(:content AS jsonb), :at)
                    ON CONFLICT (article_id) DO NOTHING
                    RETURNING id
                    """
                ),
                {
                    "id": explanation_id,
                    "article_id": article_id,
                    "content": json.dumps(asdict(explanation)),
                    "at": at,
                },
            ).scalar_one_or_none()
        return explanation_id if kept is None else kept

    def important_words(self) -> list[tuple[str, float]]:
        """Le poids moyen de chaque mot, sur tous les titres déjà expliqués."""
        query = text(
            """
            SELECT lower(item.word) AS word, avg(abs(item.contribution)) AS importance
            FROM article_explanations,
                 jsonb_to_recordset(content -> 'words')
                     AS item(word text, contribution double precision)
            GROUP BY lower(item.word)
            ORDER BY importance DESC, word
            LIMIT :limit
            """
        )
        with self.engine.connect() as connection:
            rows = connection.execute(query, {"limit": MAX_IMPORTANT_WORDS}).all()
        return [(row.word, float(row.importance)) for row in rows]
