"""Test face à l'incertitude d'une stratégie (EXT-35) : une troisième sorte d'étude.

Révision : 0047
Précédente : 0046
Créée le : 2026-11-08
"""

from alembic import op

revision: str = "0047"
down_revision: str | None = "0046"
branch_labels: str | None = None
depends_on: str | None = None


def upgrade() -> None:
    op.execute("ALTER TABLE strategy_studies DROP CONSTRAINT strategy_studies_kind_check")
    op.execute(
        "ALTER TABLE strategy_studies ADD CONSTRAINT strategy_studies_kind_check "
        "CHECK (kind IN ('TUNING', 'PATHS', 'UNCERTAINTY'))"
    )


def downgrade() -> None:
    op.execute("DELETE FROM strategy_studies WHERE kind = 'UNCERTAINTY'")
    op.execute("ALTER TABLE strategy_studies DROP CONSTRAINT strategy_studies_kind_check")
    op.execute(
        "ALTER TABLE strategy_studies ADD CONSTRAINT strategy_studies_kind_check "
        "CHECK (kind IN ('TUNING', 'PATHS'))"
    )
