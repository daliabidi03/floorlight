"""L'agent de trading (IA-AGT-01 à 04, ADR-028 D13).

Révision : 0007
Précédente : 0006
Créée le : 2026-11-06

`agent_runs` : chaque entraînement, figé tel que montré (`content`), journal des décisions compris.
`agent_decision_reviews` : l'avis de l'utilisateur sur une décision, séparé pour ne jamais toucher
à ce que l'agent a décidé. `owner_id` vient de core : aucune clé étrangère entre schémas.
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0007"
down_revision: str | None = "0006"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute(
        """
        CREATE TABLE agent_runs (
            id         uuid PRIMARY KEY,
            owner_id   uuid NOT NULL,
            symbol     text NOT NULL,
            algorithm  text NOT NULL CHECK (algorithm IN ('PPO', 'DQN')),
            content    jsonb NOT NULL,
            created_at timestamptz NOT NULL
        )
        """
    )
    op.execute("CREATE INDEX agent_runs_of_owner ON agent_runs (owner_id, created_at DESC)")
    op.execute(
        """
        CREATE TABLE agent_decision_reviews (
            run_id      uuid NOT NULL REFERENCES agent_runs (id) ON DELETE CASCADE,
            day         date NOT NULL,
            verdict     text NOT NULL CHECK (verdict IN ('AGREE', 'DISAGREE')),
            reviewed_at timestamptz NOT NULL,
            PRIMARY KEY (run_id, day)
        )
        """
    )


def downgrade() -> None:
    op.execute("DROP TABLE agent_decision_reviews")
    op.execute("DROP TABLE agent_runs")
