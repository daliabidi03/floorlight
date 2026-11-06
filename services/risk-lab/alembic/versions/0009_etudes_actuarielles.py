"""Les études actuarielles (ACT-04, ACT-00, ADR-038 D7 et D8).

Révision : 0009
Précédente : 0008
Créée le : 2026-11-06

`actuarial_studies` : une étude de provisionnement ou une simulation de ruine, figée telle que
montrée, à rouvrir depuis « Mes analyses ».
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0009"
down_revision: str | None = "0008"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute(
        """
        CREATE TABLE actuarial_studies (
            id         uuid PRIMARY KEY,
            owner_id   uuid NOT NULL,
            kind       text NOT NULL CHECK (kind IN ('RESERVING', 'RUIN')),
            name       text NOT NULL,
            content    jsonb NOT NULL,
            created_at timestamptz NOT NULL
        )
        """
    )
    op.execute(
        "CREATE INDEX actuarial_studies_of_owner "
        "ON actuarial_studies (owner_id, kind, created_at DESC)"
    )


def downgrade() -> None:
    op.execute("DROP TABLE actuarial_studies")
