"""Prédiction de tendance : calculs longs, journal d'audit, modèles entraînés, analyses gardées.

Révision : 0002
Précédente : 0001
Créée le : 2026-11-03

- `jobs` et `audit_outbox` : les tables des bibliothèques `floorlight-jobs` et `floorlight-audit`.
- `trend_models` : un entraînement par ligne (version d'un instrument), ses mesures hors
  échantillon, sa source de données et l'exécution MLflow qui garde ses modèles (ADR-028 D2) ; au
  plus une version active par instrument.
- `prediction_analyses` : les prédictions qu'un utilisateur a gardées dans « Mes analyses » (UI-09).
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0002"
down_revision: str | None = "0001"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute(
        """
        CREATE TABLE jobs (
            id uuid PRIMARY KEY,
            owner_id uuid NOT NULL,
            kind text NOT NULL,
            status text NOT NULL
                CHECK (status IN ('QUEUED', 'RUNNING', 'SUCCEEDED', 'FAILED', 'CANCELLED')),
            progress smallint NOT NULL CHECK (progress BETWEEN 0 AND 100),
            message text NOT NULL,
            parameters jsonb NOT NULL,
            result_id uuid,
            error text,
            is_cancel_requested boolean NOT NULL,
            created_at timestamptz NOT NULL,
            started_at timestamptz,
            heartbeat_at timestamptz,
            finished_at timestamptz
        )
        """
    )
    op.execute("CREATE INDEX jobs_waiting ON jobs (created_at) WHERE status = 'QUEUED'")
    op.execute("CREATE INDEX jobs_running ON jobs (heartbeat_at) WHERE status = 'RUNNING'")
    op.execute("CREATE INDEX jobs_by_owner ON jobs (owner_id, created_at DESC)")
    op.execute(
        """
        CREATE TABLE audit_outbox (
            id             uuid PRIMARY KEY,
            occurred_at    timestamptz NOT NULL,
            actor_id       uuid NOT NULL,
            actor_roles    text[] NOT NULL,
            action         text NOT NULL CHECK (action ~ '^[A-Z][A-Z_]{2,59}$'),
            target_type    text NOT NULL,
            target_id      text NOT NULL,
            details        jsonb NOT NULL,
            correlation_id text,
            attempts       integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
            last_error     text,
            delivered_at   timestamptz
        )
        """
    )
    op.execute(
        "CREATE INDEX audit_outbox_pending ON audit_outbox (occurred_at) WHERE delivered_at IS NULL"
    )
    op.execute(
        """
        CREATE TABLE trend_models (
            id               uuid PRIMARY KEY,
            symbol           text NOT NULL,
            version          integer NOT NULL CHECK (version > 0),
            is_active        boolean NOT NULL,
            -- Le modèle appris retenu ; la référence naïve n'est jamais retenue (ADR-028 D4)
            chosen_algorithm text NOT NULL
                CHECK (chosen_algorithm IN ('ARIMA', 'XGBOOST', 'LSTM')),
            -- Mesures hors échantillon de chaque modèle comparé, référence comprise (ADR-028 D4)
            scores           jsonb NOT NULL,
            global_importance jsonb NOT NULL,
            -- Sources des journées d'entraînement (nom, licence, récupération), citées à l'écran ;
            -- synthétique si une seule journée l'est
            data_sources     jsonb NOT NULL,
            has_synthetic_days boolean NOT NULL,
            first_day        date NOT NULL,
            last_day         date NOT NULL,
            first_test_day   date NOT NULL,
            last_test_day    date NOT NULL,
            seed             integer NOT NULL,
            mlflow_run_id    text NOT NULL,
            trained_by       uuid NOT NULL,
            trained_at       timestamptz NOT NULL,
            UNIQUE (symbol, version)
        )
        """
    )
    op.execute(
        "CREATE UNIQUE INDEX trend_models_one_active ON trend_models (symbol) WHERE is_active"
    )
    op.execute(
        """
        CREATE TABLE prediction_analyses (
            id         uuid PRIMARY KEY,
            owner_id   uuid NOT NULL,
            symbol     text NOT NULL,
            model_id   uuid NOT NULL REFERENCES trend_models (id),
            -- La prédiction telle qu'affichée : valeur, intervalle, explication, mesures
            prediction jsonb NOT NULL,
            created_at timestamptz NOT NULL
        )
        """
    )
    op.execute(
        "CREATE INDEX prediction_analyses_by_owner "
        "ON prediction_analyses (owner_id, created_at DESC)"
    )


def downgrade() -> None:
    op.execute("DROP TABLE prediction_analyses")
    op.execute("DROP TABLE trend_models")
    op.execute("DROP TABLE audit_outbox")
    op.execute("DROP TABLE jobs")
