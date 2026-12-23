"""Les résultats du moteur de marché, tous utilisateurs confondus (ADM-08)."""

from dataclasses import dataclass
from datetime import datetime
from uuid import UUID

from sqlalchemy import Engine, text

MAX_RESULTS = 200
QUERY = text(
    """
    SELECT id, kind_label, name, owner_id, created_at FROM (
        SELECT id, 'Backtest' AS kind_label, name, owner_id, created_at FROM backtests
        UNION ALL
        SELECT id, 'Backtest de paires', name, owner_id, created_at FROM pairs_backtests
        UNION ALL
        SELECT id, 'Scénario de marché', coalesce(scenario ->> 'title', scenario_code), owner_id,
            started_at AS created_at
        FROM scenario_runs
    ) AS results
    WHERE CAST(:query AS text) IS NULL OR name ILIKE '%' || CAST(:query AS text) || '%'
    ORDER BY created_at DESC
    LIMIT :limit
    """
)


@dataclass(frozen=True)
class ResultSummary:
    id: UUID
    kind_label: str
    name: str
    owner_id: UUID
    created_at: datetime


def list_results(engine: Engine, query: str | None) -> list[ResultSummary]:
    wanted = query.strip() if query else None
    with engine.connect() as connection:
        rows = connection.execute(QUERY, {"query": wanted or None, "limit": MAX_RESULTS})
        return [ResultSummary(**row) for row in rows.mappings()]
