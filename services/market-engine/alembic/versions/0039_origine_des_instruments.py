"""Origine de l'historique d'un instrument, et relance des mises à jour (ADR-035).

Révision : 0039
Précédente : 0038
Créée le : 2026-11-06

- `history_ranges` compte désormais les séances et date la dernière écriture, pour dire d'où vient
  l'historique d'un instrument sans relire ses bougies.
- `data_refreshes` : les demandes de l'administrateur, lues par les processus de collecte.
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0039"
down_revision: str | None = "0038"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute(
        """
        ALTER TABLE history_ranges
            ADD COLUMN sessions integer NOT NULL DEFAULT 0,
            ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now()
        """
    )
    op.execute(
        """
        UPDATE history_ranges AS range
        SET sessions = counted.sessions
        FROM (
            SELECT symbol, count(*) AS sessions
            FROM candles
            WHERE timeframe = 'D1' AND series = 'HISTORICAL'
            GROUP BY symbol
        ) AS counted
        WHERE counted.symbol = range.symbol
        """
    )
    op.execute("ALTER TABLE history_ranges ALTER COLUMN sessions DROP DEFAULT")
    op.execute(
        """
        CREATE TABLE data_refreshes (
            feed         text PRIMARY KEY CHECK (feed IN ('NEWS', 'OFFICIAL_DATA')),
            requested_at timestamptz NOT NULL,
            handled_at   timestamptz
        )
        """
    )


def downgrade() -> None:
    op.execute("DROP TABLE data_refreshes")
    op.execute("ALTER TABLE history_ranges DROP COLUMN sessions, DROP COLUMN updated_at")
