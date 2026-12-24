"""Le test de niveau de la Salle des jeux (EXT-249, ADR-118).

Révision : 0057
Précédente : 0056
Créée le : 2026-12-24

`game_placements` : un essai par ligne, jamais modifié. Le meilleur départ des essais qui comptent
ouvre les niveaux ; aucune partie, aucun score n'est créé ni changé. `reset_at` marque les essais
d'avant une remise à zéro de la progression, comme dans `game_runs` : rien n'est effacé.
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0057"
down_revision: str | None = "0056"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "game_placements",
        sa.Column("id", postgresql.UUID(), primary_key=True),
        sa.Column("owner_id", postgresql.UUID(), nullable=False),
        sa.Column("attempt", sa.Integer(), nullable=False),
        sa.Column(
            "start_chapter",
            sa.SmallInteger(),
            sa.ForeignKey("game_chapters.number"),
            nullable=False,
        ),
        sa.Column("correct_count", sa.SmallInteger(), nullable=False),
        sa.Column("answers", postgresql.JSONB(), nullable=False),
        sa.Column("taken_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("reset_at", sa.DateTime(timezone=True), nullable=True),
        # Deux envois au même instant ne font qu'un essai
        sa.UniqueConstraint("owner_id", "attempt"),
        sa.CheckConstraint("attempt > 0", name="game_placements_attempt_check"),
        sa.CheckConstraint("correct_count >= 0", name="game_placements_correct_count_check"),
    )


def downgrade() -> None:
    op.drop_table("game_placements")
