"""Salle des jeux administrée (EXT-47 à EXT-49, ADR-050 D3 à D5).

Révision : 0050
Précédente : 0049
Créée le : 2026-11-09

- `game_levels` : un niveau peut être désactivé ; son capital et sa durée peuvent remplacer ceux de
  son scénario (nuls : ceux du scénario) ; l'auteur et la date du dernier réglage sont gardés.
- `game_runs.is_test` : la partie d'un administrateur qui teste un niveau, jamais classée.
- `game_level_access` : l'administrateur ouvre ou ferme un niveau pour un joueur.
- `game_runs.reset_at` : la partie d'avant une remise à zéro de la progression du joueur ; elle
  reste en base (rien n'est effacé), mais ne compte plus. `game_progress_resets` garde la date et
  l'auteur de la dernière remise à zéro de chaque joueur.
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0050"
down_revision: str | None = "0049"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "game_levels",
        sa.Column("is_enabled", sa.Boolean(), nullable=False, server_default=sa.true()),
    )
    op.add_column("game_levels", sa.Column("capital", sa.Numeric(24, 2), nullable=True))
    op.add_column("game_levels", sa.Column("session_count", sa.Integer(), nullable=True))
    op.add_column("game_levels", sa.Column("updated_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("game_levels", sa.Column("updated_by", postgresql.UUID(), nullable=True))
    op.create_check_constraint(
        "game_levels_capital_check",
        "game_levels",
        "capital IS NULL OR capital BETWEEN 1000 AND 10000000",
    )
    op.create_check_constraint(
        "game_levels_session_count_check",
        "game_levels",
        "session_count IS NULL OR session_count BETWEEN 10 AND 60",
    )
    op.add_column(
        "game_runs",
        sa.Column("is_test", sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    op.add_column("game_runs", sa.Column("reset_at", sa.DateTime(timezone=True), nullable=True))
    op.create_table(
        "game_level_access",
        sa.Column("owner_id", postgresql.UUID(), nullable=False),
        sa.Column(
            "level_code",
            sa.Text(),
            sa.ForeignKey("game_levels.code", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("is_open", sa.Boolean(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_by", postgresql.UUID(), nullable=False),
        sa.PrimaryKeyConstraint("owner_id", "level_code"),
    )
    op.create_table(
        "game_progress_resets",
        sa.Column("owner_id", postgresql.UUID(), primary_key=True),
        sa.Column("reset_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("reset_by", postgresql.UUID(), nullable=False),
    )


def downgrade() -> None:
    op.drop_table("game_progress_resets")
    op.drop_table("game_level_access")
    op.drop_column("game_runs", "reset_at")
    op.drop_column("game_runs", "is_test")
    op.drop_constraint("game_levels_session_count_check", "game_levels", type_="check")
    op.drop_constraint("game_levels_capital_check", "game_levels", type_="check")
    for column in ("updated_by", "updated_at", "session_count", "capital", "is_enabled"):
        op.drop_column("game_levels", column)
