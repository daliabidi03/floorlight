"""Les résultats des modèles d'IA, tous utilisateurs confondus (ADM-08)."""

from dataclasses import dataclass
from datetime import datetime
from uuid import UUID

from sqlalchemy import Engine, text

MAX_RESULTS = 200
QUERY = text(
    """
    SELECT id, kind_label, name, owner_id, created_at FROM (
        SELECT id, 'Agent de trading' AS kind_label, algorithm || ' sur ' || symbol AS name,
               owner_id, created_at
        FROM agent_runs
        UNION ALL
        SELECT id, 'Prédiction de tendance', symbol, owner_id, created_at
        FROM prediction_analyses
        UNION ALL
        SELECT id, 'Analyse d''un actif', symbol, owner_id, created_at FROM asset_analyses
        UNION ALL
        SELECT id, 'Recommandation de portefeuille', 'Portefeuille', owner_id, created_at
        FROM portfolio_recommendations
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
