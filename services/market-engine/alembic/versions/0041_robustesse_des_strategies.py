"""La robustesse d'une stratégie (EXT-14, EXT-15, ADR-040 D2 et D3).

Révision : 0041
Précédente : 0040
Créée le : 2026-11-07

- `tuning_trials` : chaque réglage essayé, compté une fois, sur un instrument et une période.
- `strategy_studies` : une étude de réglage ou un éventail de chemins, figés tels que montrés.
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0041"
down_revision: str | None = "0040"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute(
        """
        CREATE TABLE tuning_trials (
            owner_id    uuid NOT NULL,
            symbol      text NOT NULL,
            first_day   date NOT NULL,
            last_day    date NOT NULL,
            template_id text NOT NULL,
            parameters  text NOT NULL,
            created_at  timestamptz NOT NULL,
            PRIMARY KEY (owner_id, symbol, first_day, last_day, template_id, parameters)
        )
        """
    )
    op.execute(
        """
        CREATE TABLE strategy_studies (
            id         uuid PRIMARY KEY,
            owner_id   uuid NOT NULL,
            kind       text NOT NULL CHECK (kind IN ('TUNING', 'PATHS')),
            name       text NOT NULL,
            content    jsonb NOT NULL,
            created_at timestamptz NOT NULL
        )
        """
    )
    op.execute(
        "CREATE INDEX strategy_studies_of_owner ON strategy_studies (owner_id, created_at DESC)"
    )


def downgrade() -> None:
    op.execute("DROP TABLE strategy_studies")
    op.execute("DROP TABLE tuning_trials")
