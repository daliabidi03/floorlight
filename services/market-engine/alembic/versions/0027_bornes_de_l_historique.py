"""Bornes de l'historique de chaque instrument, tenues à jour à l'écriture (NFR-01).

Révision : 0027
Précédente : 0026
Créée le : 2026-10-30

- Table `history_ranges` : premier et dernier jour de l'historique journalier de chaque
  instrument, et sa source. Il n'y en a qu'une par instrument : l'historique est toujours écrit
  d'un bloc (`add_histories`, `replace_history`).
- Elle est écrite dans la même transaction que l'historique. Les réglages du moteur et les dates
  possibles du rejeu lisent ainsi 1 082 lignes, au lieu de regrouper 1,6 million de bougies à
  chaque requête (de 0,4 à 2,5 s sur la CI le 30/10/2026).
- Remplie ici à partir des bougies existantes.
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0027"
down_revision: str | None = "0026"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute(
        """
        CREATE TABLE history_ranges (
            symbol    text PRIMARY KEY REFERENCES instruments (symbol),
            first_day date NOT NULL,
            last_day  date NOT NULL,
            source    text NOT NULL REFERENCES data_sources (code),
            CHECK (first_day <= last_day)
        )
        """
    )
    op.execute(
        """
        INSERT INTO history_ranges (symbol, first_day, last_day, source)
        SELECT symbol, min(open_time)::date, max(open_time)::date, min(source)
        FROM candles
        WHERE timeframe = 'D1' AND series = 'HISTORICAL'
        GROUP BY symbol
        """
    )


def downgrade() -> None:
    op.execute("DROP TABLE history_ranges")
