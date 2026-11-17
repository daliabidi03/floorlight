"""Les stress tests publiés (EXT-138, ADR-089).

Révision : 0010
Précédente : 0009
Créée le : 2026-11-17

Un analyste publie un de ses stress tests : tout compte qui a `stress_results:read` le lit, en
lecture seule. Le résultat n'est pas copié : la publication pointe le test, figé tel qu'il a été
calculé. Retirer la publication supprime la ligne, jamais le test.
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0010"
down_revision: str | None = "0009"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute(
        """
        CREATE TABLE published_stress_tests (
            run_id       uuid PRIMARY KEY REFERENCES stress_test_runs (id) ON DELETE CASCADE,
            published_by uuid NOT NULL,
            title        text NOT NULL CHECK (char_length(title) BETWEEN 3 AND 120),
            note         text NOT NULL DEFAULT '' CHECK (char_length(note) <= 500),
            published_at timestamptz NOT NULL
        )
        """
    )
    op.execute(
        "CREATE INDEX published_stress_tests_published_at "
        "ON published_stress_tests (published_at DESC)"
    )


def downgrade() -> None:
    op.execute("DROP TABLE published_stress_tests")
