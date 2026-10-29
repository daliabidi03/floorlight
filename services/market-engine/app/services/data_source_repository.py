"""Sources de données citées à l'écran : nom, licence, date de récupération (règle d'or 6)."""

from collections.abc import Iterable
from dataclasses import dataclass
from datetime import datetime

from sqlalchemy import Engine, text


@dataclass(frozen=True, slots=True)
class DataSource:
    code: str
    name: str
    kind: str
    url: str | None
    licence: str
    retrieved_at: datetime | None


class DataSourceRepository:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    def find_all(self, codes: Iterable[str]) -> list[DataSource]:
        wanted = sorted(set(codes))
        if not wanted:
            return []
        query = text(
            """
            SELECT code, name, kind, url, licence, retrieved_at
            FROM data_sources
            WHERE code = ANY(:codes)
            ORDER BY code
            """
        )
        with self.engine.connect() as connection:
            rows = connection.execute(query, {"codes": wanted}).mappings().all()
        return [DataSource(**row) for row in rows]

    def find_official(self) -> list[DataSource]:
        """Les institutions publiques citées (ADR-015 D7), par nom."""
        query = text(
            """
            SELECT code, name, kind, url, licence, retrieved_at
            FROM data_sources
            WHERE is_official
            ORDER BY name
            """
        )
        with self.engine.connect() as connection:
            rows = connection.execute(query).mappings().all()
        return [DataSource(**row) for row in rows]

    def mark_retrieved(self, code: str, retrieved_at: datetime) -> None:
        with self.engine.begin() as connection:
            connection.execute(
                text("UPDATE data_sources SET retrieved_at = :at WHERE code = :code"),
                {"at": retrieved_at, "code": code},
            )
