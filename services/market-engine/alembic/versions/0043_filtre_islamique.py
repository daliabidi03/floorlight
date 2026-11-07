"""Les seuils du filtre de conformité islamique (EXT-05, ADR-040 D9)."""

from collections.abc import Sequence

from alembic import op

revision: str = "0043"
down_revision: str | None = "0042"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute(
        """
        CREATE TABLE islamic_screening_settings (
            id              boolean PRIMARY KEY DEFAULT true CHECK (id),
            max_debt_share  numeric(5, 4) NOT NULL,
            max_cash_share  numeric(5, 4) NOT NULL,
            updated_at      timestamptz NOT NULL DEFAULT now(),
            updated_by      uuid
        )
        """
    )
    op.execute(
        """
        INSERT INTO islamic_screening_settings (max_debt_share, max_cash_share)
        VALUES (0.30, 0.30)
        """
    )


def downgrade() -> None:
    op.execute("DROP TABLE islamic_screening_settings")
