"""Machine à remonter le temps : trois crises réelles à rejouer (EXT-01, ADR-040 D7).

Définitions dans `alembic/data/crises_reelles.json`. Le mouvement et la volatilité de chaque phase
sont mesurés sur les cours réels ; ils ne servent qu'aux coûts d'exécution de la partie.
"""

import json
from collections.abc import Sequence
from pathlib import Path

import sqlalchemy as sa
from alembic import op

revision: str = "0042"
down_revision: str | None = "0041"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

CRISES_FILE = Path(__file__).parent.parent / "data" / "crises_reelles.json"


def upgrade() -> None:
    crises = json.loads(CRISES_FILE.read_text(encoding="utf-8"))
    connection = op.get_bind()
    # L'ordre d'affichage est unique : les crises réelles passent avant les scénarios livrés
    for order, crisis in enumerate(crises, start=-len(crises)):
        connection.execute(
            sa.text(
                """
                INSERT INTO market_scenarios (code, definition, display_order)
                VALUES (:code, CAST(:definition AS jsonb), :display_order)
                """
            ),
            {"code": crisis["code"], "definition": json.dumps(crisis), "display_order": order},
        )


def downgrade() -> None:
    crises = json.loads(CRISES_FILE.read_text(encoding="utf-8"))
    op.get_bind().execute(
        sa.text("DELETE FROM market_scenarios WHERE code = ANY(:codes)"),
        {"codes": [crisis["code"] for crisis in crises]},
    )
