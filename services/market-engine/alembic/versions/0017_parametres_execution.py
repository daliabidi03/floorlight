"""Paramètres du modèle d'exécution, par classe d'actif (TRD-02, ADM-06, ADR-002 D7).

Révision : 0017
Précédente : 0016
Créée le : 2026-10-28

- `execution_parameters` : fourchette, frais de courtage, coefficient d'impact, part du volume
  quotidien exécutable en un passage, volatilité et volume pris quand l'instrument n'a pas les
  siens. Réglables par l'administrateur (version, auteur, journal d'audit).
- Valeurs de départ : celles de `DEFAULT_PARAMETERS` du modèle d'exécution 1.0.0
  (`libs/execution-model`), recopiées ici pour que cette migration ne change jamais.
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0017"
down_revision: str | None = "0016"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

# (classe, fourchette pb, frais pb, coefficient d'impact, participation, volatilité, volume)
DEFAULTS = [
    ("EQUITY", "5", "10", "0.5", "0.05", "0.25", "1000000"),
    ("BOND", "4", "5", "0.5", "0.05", "0.06", "100000"),
    ("COMMODITY", "5", "5", "0.5", "0.05", "0.25", "200000"),
    ("FOREX", "2", "0", "0.3", "0.05", "0.08", "1000000000"),
]


def upgrade() -> None:
    op.execute(
        """
        CREATE TABLE execution_parameters (
            asset_class               text PRIMARY KEY
                CHECK (asset_class IN ('EQUITY', 'BOND', 'COMMODITY', 'FOREX')),
            spread_bps                numeric(10, 4) NOT NULL CHECK (spread_bps BETWEEN 0 AND 500),
            commission_bps            numeric(10, 4) NOT NULL
                CHECK (commission_bps BETWEEN 0 AND 200),
            impact_coefficient        numeric(10, 4) NOT NULL
                CHECK (impact_coefficient BETWEEN 0 AND 5),
            max_participation         numeric(6, 4)  NOT NULL
                CHECK (max_participation > 0 AND max_participation <= 1),
            default_annual_volatility numeric(8, 4)  NOT NULL
                CHECK (default_annual_volatility BETWEEN 0 AND 3),
            default_daily_volume      numeric(24, 4) NOT NULL CHECK (default_daily_volume > 0),
            version                   integer        NOT NULL DEFAULT 1,
            updated_at                timestamptz    NOT NULL DEFAULT now(),
            updated_by                uuid
        )
        """
    )
    connection = op.get_bind()
    for row in DEFAULTS:
        connection.exec_driver_sql(
            """
            INSERT INTO execution_parameters (asset_class, spread_bps, commission_bps,
                impact_coefficient, max_participation, default_annual_volatility,
                default_daily_volume)
            VALUES (%s, %s, %s, %s, %s, %s, %s)
            """,
            row,
        )


def downgrade() -> None:
    op.execute("DROP TABLE execution_parameters")
