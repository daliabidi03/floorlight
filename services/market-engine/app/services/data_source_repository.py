"""Sources de données citées à l'écran : nom, licence, date de récupération (règle d'or 6)."""

from collections.abc import Iterable
from dataclasses import dataclass
from datetime import date, datetime

from sqlalchemy import Engine, text


@dataclass(frozen=True, slots=True)
class DataSource:
    code: str
    name: str
    kind: str
    url: str | None
    licence: str
    retrieved_at: datetime | None
    # Page « Sources et méthodologie » (ADR-029 D4) : ce qu'elle fournit, fréquence et retard
    provides: str = ""
    cadence: str = ""
    is_official: bool = False
    # Sous le graphique d'un instrument : la dernière séance de ces données (EXT-242)
    last_session: date | None = None


COLUMNS = "code, name, kind, url, licence, retrieved_at, provides, cadence, is_official"


class DataSourceRepository:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    def find_all(self, codes: Iterable[str]) -> list[DataSource]:
        wanted = sorted(set(codes))
        if not wanted:
            return []
        query = text(
            f"SELECT {COLUMNS} FROM data_sources WHERE code = ANY(:codes) ORDER BY code"  # noqa: S608
        )
        with self.engine.connect() as connection:
            rows = connection.execute(query, {"codes": wanted}).mappings().all()
        return [DataSource(**row) for row in rows]

    def find_official(self) -> list[DataSource]:
        """Les institutions publiques citées (ADR-015 D7), par nom."""
        query = text(f"SELECT {COLUMNS} FROM data_sources WHERE is_official ORDER BY name")  # noqa: S608
        with self.engine.connect() as connection:
            rows = connection.execute(query).mappings().all()
        return [DataSource(**row) for row in rows]

    def find_every(self) -> list[DataSource]:
        """Toutes les sources, par nature puis par nom : la page « Sources » (ADR-029 D4)."""
        query = text(f"SELECT {COLUMNS} FROM data_sources ORDER BY kind, name")  # noqa: S608
        with self.engine.connect() as connection:
            rows = connection.execute(query).mappings().all()
        return [DataSource(**row) for row in rows]

    def mark_retrieved(self, code: str, retrieved_at: datetime) -> None:
        with self.engine.begin() as connection:
            connection.execute(
                text("UPDATE data_sources SET retrieved_at = :at WHERE code = :code"),
                {"at": retrieved_at, "code": code},
            )
