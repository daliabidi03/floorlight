"""Score des actifs : les versions du modèle commun (IA-PRD-04, ADR-028 D9).

Révision : 0003
Précédente : 0002
Créée le : 2026-11-05

- `asset_score_models` : une ligne par entraînement. Une seule version est active : c'est elle qui
  note les instruments.
- `asset_analyses` : les signaux et les notes qu'un utilisateur a gardés dans « Mes analyses ».
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0003"
down_revision: str | None = "0002"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute(
        """
        CREATE TABLE asset_score_models (
            id                 uuid PRIMARY KEY,
            version            integer NOT NULL UNIQUE CHECK (version > 0),
            is_active          boolean NOT NULL,
            -- Erreurs hors échantillon des deux modèles et de leurs références
            scores             jsonb NOT NULL,
            risk_importance    jsonb NOT NULL,
            return_importance  jsonb NOT NULL,
            symbols            jsonb NOT NULL,
            data_sources       jsonb NOT NULL,
            has_synthetic_days boolean NOT NULL,
            first_day          date NOT NULL,
            last_day           date NOT NULL,
            first_test_day     date NOT NULL,
            last_test_day      date NOT NULL,
            seed               integer NOT NULL,
            mlflow_run_id      text NOT NULL,
            trained_by         uuid NOT NULL,
            trained_at         timestamptz NOT NULL
        )
        """
    )
    op.execute(
        "CREATE UNIQUE INDEX asset_score_models_one_active "
        "ON asset_score_models (is_active) WHERE is_active"
    )
    op.execute(
        """
        CREATE TABLE asset_analyses (
            id         uuid PRIMARY KEY,
            owner_id   uuid NOT NULL,
            symbol     text NOT NULL,
            kind       text NOT NULL CHECK (kind IN ('MARKET_SIGNALS', 'ASSET_SCORE')),
            -- Le résultat tel qu'affiché : il se rouvre sans recalcul
            content    jsonb NOT NULL,
            created_at timestamptz NOT NULL
        )
        """
    )
    op.execute("CREATE INDEX asset_analyses_by_owner ON asset_analyses (owner_id, created_at DESC)")


def downgrade() -> None:
    op.execute("DROP TABLE asset_analyses")
    op.execute("DROP TABLE asset_score_models")
