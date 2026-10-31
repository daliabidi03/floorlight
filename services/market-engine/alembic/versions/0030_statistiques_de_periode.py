"""Résumé des marchés de la page d'accueil (refonte visuelle 2, ADR-022).

Révision : 0030
Précédente : 0029
Créée le : 2026-10-31

- Table `period_statistics` : pour chaque instrument et chaque période (1 jour, 1 semaine, 1 mois,
  1 an, tout l'historique), la séance et le cours de départ, la volatilité et l'activité relative
  (F-MKT-19 à F-MKT-22), et la courbe miniature de la période (au plus 60 clôtures). Recalculée
  tous les quarts d'heure par le processus `official-data`, sur les mêmes séances que les
  graphiques ; l'API y ajoute le dernier cours, pour une variation en direct.
- Table `country_indicators` : un indicateur par pays et par année, d'une source officielle
  (inflation de la Banque mondiale pour la carte de l'économie mondiale).
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0030"
down_revision: str | None = "0029"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute(
        """
        CREATE TABLE period_statistics (
            symbol text NOT NULL REFERENCES instruments (symbol) ON DELETE CASCADE,
            period text NOT NULL
                CHECK (period IN ('ONE_DAY', 'ONE_WEEK', 'ONE_MONTH', 'ONE_YEAR', 'SINCE_START')),
            start_day date NOT NULL,
            start_close numeric(24, 10) NOT NULL CHECK (start_close > 0),
            end_day date NOT NULL CHECK (end_day >= start_day),
            end_close numeric(24, 10) NOT NULL,
            volatility double precision,
            relative_volume double precision,
            is_shorter_than_period boolean NOT NULL,
            has_synthetic_history boolean NOT NULL,
            points jsonb NOT NULL,
            computed_at timestamptz NOT NULL,
            PRIMARY KEY (symbol, period)
        )
        """
    )
    op.execute("CREATE INDEX period_statistics_by_period ON period_statistics (period)")
    op.execute(
        """
        CREATE TABLE country_indicators (
            country_code text NOT NULL CHECK (country_code ~ '^[A-Z]{3}$'),
            indicator text NOT NULL CHECK (indicator IN ('INFLATION')),
            year smallint NOT NULL CHECK (year BETWEEN 1960 AND 2100),
            value double precision NOT NULL,
            country_name text NOT NULL,
            source text NOT NULL REFERENCES data_sources (code),
            retrieved_at timestamptz NOT NULL,
            PRIMARY KEY (country_code, indicator)
        )
        """
    )


def downgrade() -> None:
    op.execute("DROP TABLE country_indicators")
    op.execute("DROP TABLE period_statistics")
