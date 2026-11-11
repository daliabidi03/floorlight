"""Le « pourquoi » de chaque phase des scénarios livrés (EXT-82, ADR-061).

Révision : 0052
Précédente : 0051
Créée le : 2026-11-11

Relit `alembic/data/pourquoi_des_phases.json` : pour chaque scénario livré, le mécanisme de chaque
phase, rattaché à son titre. Une phase qu'un instructeur a renommée ou ajoutée n'est pas touchée :
le texte ne va qu'à la phase qui porte encore le titre livré.
"""

import json
from collections.abc import Sequence
from pathlib import Path

import sqlalchemy as sa
from alembic import op

revision: str = "0052"
down_revision: str | None = "0051"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

WHY_FILE = Path(__file__).parent.parent / "data" / "pourquoi_des_phases.json"


def _rewrite(add: bool) -> None:
    whys: dict[str, dict[str, str]] = json.loads(WHY_FILE.read_text(encoding="utf-8"))["scenarios"]
    connection = op.get_bind()
    rows = connection.execute(
        sa.text("SELECT code, definition FROM market_scenarios WHERE code = ANY(:codes)"),
        {"codes": list(whys)},
    ).all()
    for code, definition in rows:
        for phase in definition["phases"]:
            if add and phase["title"] in whys[code]:
                phase["why"] = whys[code][phase["title"]]
            elif not add:
                phase.pop("why", None)
        connection.execute(
            sa.text(
                "UPDATE market_scenarios SET definition = CAST(:definition AS jsonb) "
                "WHERE code = :code"
            ),
            {"code": code, "definition": json.dumps(definition, ensure_ascii=False)},
        )


def upgrade() -> None:
    _rewrite(add=True)


def downgrade() -> None:
    _rewrite(add=False)
