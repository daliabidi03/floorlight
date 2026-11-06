"""Les résultats du Risk Lab, tous utilisateurs confondus (ADM-08)."""

from dataclasses import dataclass
from datetime import datetime
from uuid import UUID

from sqlalchemy import Engine, text

MAX_RESULTS = 200
QUERY = text(
    """
    SELECT id, kind_label, name, owner_id, created_at FROM (
        SELECT id, 'Stress test' AS kind_label, content ->> 'scenario_name' AS name, owner_id,
               created_at
        FROM stress_test_runs
        UNION ALL
        SELECT id, 'Tarif', name, owner_id, created_at FROM pricing_models
        UNION ALL
        SELECT id, 'Sinistralité', name, owner_id, created_at FROM claim_models
        UNION ALL
        SELECT id,
               CASE kind WHEN 'RESERVING' THEN 'Provisionnement' ELSE 'Simulation de ruine' END,
               name, owner_id, created_at
        FROM actuarial_studies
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
