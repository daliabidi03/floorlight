"""La durée choisie d'une partie de la Salle des jeux et le rythme de son horloge (EXT-153).

Revision ID: 0054
Revises: 0053
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0054"
down_revision: str | None = "0053"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    # Vides pour les parties d'avant : elles gardent la durée écrite par leur scénario
    op.add_column(
        "game_runs",
        sa.Column("duration_minutes", sa.Integer(), nullable=True),
    )
    op.add_column("game_runs", sa.Column("seconds_per_session", sa.Float(), nullable=True))
    op.create_check_constraint(
        "game_runs_duration_minutes_check",
        "game_runs",
        "duration_minutes IS NULL OR duration_minutes IN (15, 20, 25, 30)",
    )


def downgrade() -> None:
    op.drop_constraint("game_runs_duration_minutes_check", "game_runs")
    op.drop_column("game_runs", "seconds_per_session")
    op.drop_column("game_runs", "duration_minutes")
