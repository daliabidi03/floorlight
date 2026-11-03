"""Backtests de trading de paires (Phase 6 : FOR-04 ; ADR-024 D4).

Révision : 0033
Précédente : 0032
Créée le : 2026-11-03

- Table `pairs_backtests` : le résultat d'un backtest de paires, rouvrable dans « Mes analyses ».
  Une ligne par backtest ; la stratégie de paires et sa référence (mesures, courbe de valeur,
  exécutions) et l'écart réduit de chaque séance en JSON, lus et écrits d'un bloc. Seul son
  propriétaire la lit (vérifié par le service). Le calcul passe par la table `jobs` (0029).
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0033"
down_revision: str | None = "0032"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute(
        """
        CREATE TABLE pairs_backtests (
            id uuid PRIMARY KEY,
            owner_id uuid NOT NULL,
            job_id uuid NOT NULL UNIQUE REFERENCES jobs (id),
            name text NOT NULL CHECK (length(name) BETWEEN 1 AND 120),
            symbol_a text NOT NULL REFERENCES instruments (symbol),
            name_a text NOT NULL,
            symbol_b text NOT NULL REFERENCES instruments (symbol),
            name_b text NOT NULL,
            currency text NOT NULL,
            formation_first_day date NOT NULL,
            first_day date NOT NULL,
            last_day date NOT NULL,
            initial_capital numeric(24, 8) NOT NULL CHECK (initial_capital > 0),
            rules jsonb NOT NULL,
            model jsonb NOT NULL,
            strategies jsonb NOT NULL,
            z_scores jsonb NOT NULL,
            sources text[] NOT NULL,
            is_synthetic boolean NOT NULL,
            execution_model_version text NOT NULL,
            execution_parameters_versions jsonb NOT NULL,
            created_at timestamptz NOT NULL,
            CHECK (symbol_a <> symbol_b),
            CHECK (formation_first_day < first_day AND first_day < last_day)
        )
        """
    )
    op.execute(
        "CREATE INDEX pairs_backtests_by_owner ON pairs_backtests (owner_id, created_at DESC)"
    )


def downgrade() -> None:
    op.execute("DROP TABLE pairs_backtests")
