"""Mode Réel différé (CLAUDE.md §5, ADR-007 D17).

Révision : 0010
Précédente : 0009
Créée le : 2026-10-28

- série de bougies `REAL` : les bougies construites avec les cotations réelles différées, à part
  de celles du mode Simulé (`LIVE`) et du rejeu (`REPLAY`) ;
- la source `REAL_DELAYED` désigne enfin son fournisseur : Yahoo Finance.
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0010"
down_revision: str | None = "0009"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute("ALTER TABLE candles DROP CONSTRAINT candles_series_check")
    op.execute(
        "ALTER TABLE candles ADD CONSTRAINT candles_series_check "
        "CHECK (series IN ('LIVE', 'HISTORICAL', 'REPLAY', 'REAL'))"
    )
    op.execute(
        """
        UPDATE data_sources SET
            name = 'Yahoo Finance, cotations différées (mode Réel différé)',
            url = 'https://finance.yahoo.com',
            licence = 'Conditions d''utilisation de Yahoo : usage personnel et pédagogique ; '
                || 'cotations différées selon la place, interrogées une fois par minute, '
                || 'jamais redistribuées'
        WHERE code = 'REAL_DELAYED'
        """
    )


def downgrade() -> None:
    op.execute("DELETE FROM candles WHERE series = 'REAL'")
    op.execute("ALTER TABLE candles DROP CONSTRAINT candles_series_check")
    op.execute(
        "ALTER TABLE candles ADD CONSTRAINT candles_series_check "
        "CHECK (series IN ('LIVE', 'HISTORICAL', 'REPLAY'))"
    )
    op.execute(
        """
        UPDATE data_sources SET
            name = 'Fournisseur de données réelles différées (mode Réel différé)',
            url = NULL,
            licence = 'Précisé avec le fournisseur retenu (ADR-007, tranche 6)'
        WHERE code = 'REAL_DELAYED'
        """
    )
