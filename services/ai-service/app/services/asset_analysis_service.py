"""Les signaux et les notes gardés dans « Mes analyses » (UI-09, ADR-028 D9).

Chacun garde le résultat tel qu'il était affiché : il se rouvre sans recalcul, même quand le
modèle a changé depuis.
"""

import json
from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime
from typing import Literal
from uuid import UUID, uuid4

from sqlalchemy import Engine, RowMapping, text

from app.services.errors import NotFoundError

AssetAnalysisKind = Literal["MARKET_SIGNALS", "ASSET_SCORE"]
COLUMNS = "id, owner_id, symbol, kind, content, created_at"


@dataclass(frozen=True)
class AssetAnalysis:
    id: UUID
    owner_id: UUID
    symbol: str
    kind: AssetAnalysisKind
    content: dict[str, object]
    created_at: datetime


class AssetAnalysisNotFoundError(NotFoundError):
    def __init__(self) -> None:
        super().__init__("ASSET_ANALYSIS_NOT_FOUND", "Cette analyse n'existe pas parmi les vôtres.")


def _analysis(row: RowMapping) -> AssetAnalysis:
    return AssetAnalysis(
        id=row["id"],
        owner_id=row["owner_id"],
        symbol=row["symbol"],
        kind=row["kind"],
        content=dict(row["content"]),
        created_at=row["created_at"],
    )


class AssetAnalysisService:
    def __init__(self, engine: Engine, clock: Callable[[], datetime]) -> None:
        self.engine = engine
        self.clock = clock

    def keep(
        self, owner_id: UUID, symbol: str, kind: AssetAnalysisKind, content: dict[str, object]
    ) -> AssetAnalysis:
        analysis = AssetAnalysis(uuid4(), owner_id, symbol, kind, content, self.clock())
        with self.engine.begin() as connection:
            connection.execute(
                text(
                    """
                    INSERT INTO asset_analyses (id, owner_id, symbol, kind, content, created_at)
                    VALUES (:id, :owner_id, :symbol, :kind, CAST(:content AS jsonb), :created_at)
                    """
                ),
                {
                    "id": analysis.id,
                    "owner_id": owner_id,
                    "symbol": symbol,
                    "kind": kind,
                    "content": json.dumps(content),
                    "created_at": analysis.created_at,
                },
            )
        return analysis

    def of_owner(self, owner_id: UUID) -> list[AssetAnalysis]:
        with self.engine.connect() as connection:
            rows = (
                connection.execute(
                    text(
                        f"SELECT {COLUMNS} FROM asset_analyses "  # noqa: S608
                        "WHERE owner_id = :owner_id ORDER BY created_at DESC, id"
                    ),
                    {"owner_id": owner_id},
                )
                .mappings()
                .all()
            )
        return [_analysis(row) for row in rows]

    def find(self, owner_id: UUID, analysis_id: UUID) -> AssetAnalysis:
        """L'analyse de son propriétaire ; celle d'un autre n'existe pas pour lui."""
        with self.engine.connect() as connection:
            row = (
                connection.execute(
                    text(
                        f"SELECT {COLUMNS} FROM asset_analyses "  # noqa: S608
                        "WHERE id = :id AND owner_id = :owner_id"
                    ),
                    {"id": analysis_id, "owner_id": owner_id},
                )
                .mappings()
                .first()
            )
        if row is None:
            raise AssetAnalysisNotFoundError
        return _analysis(row)
