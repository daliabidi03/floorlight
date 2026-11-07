"""Ce que l'agent a joué sur chaque crise réelle (EXT-02, ADR-040 D8)."""

from collections.abc import Sequence

from alembic import op

revision: str = "0011"
down_revision: str | None = "0010"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute(
        """
        CREATE TABLE scenario_agent_plays (
            code        text PRIMARY KEY,
            content     jsonb NOT NULL,
            computed_at timestamptz NOT NULL
        )
        """
    )


def downgrade() -> None:
    op.execute("DROP TABLE scenario_agent_plays")
