"""Les produits d'assurance (ACT-00, ADR-038 D3).

Révision : 0006
Précédente : 0005
Créée le : 2026-11-06

`insurance_products` : ce qu'un analyste compose. Montants en `numeric` (CLAUDE.md §9), chargements
en parts du tarif. Un produit s'archive, il ne se supprime pas : une analyse peut le citer.
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0006"
down_revision: str | None = "0005"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute(
        """
        CREATE TABLE insurance_products (
            id              uuid PRIMARY KEY,
            owner_id        uuid NOT NULL,
            name            text NOT NULL CHECK (length(name) BETWEEN 3 AND 80),
            branch          text NOT NULL CHECK (branch IN ('MOTOR', 'HOME', 'HEALTH', 'TRAVEL')),
            coverages       jsonb NOT NULL,
            deductible      numeric(14, 2) NOT NULL CHECK (deductible >= 0),
            coverage_limit  numeric(14, 2) CHECK (coverage_limit > 0),
            expense_loading numeric(5, 4) NOT NULL CHECK (expense_loading >= 0),
            profit_loading  numeric(5, 4) NOT NULL CHECK (profit_loading >= 0),
            currency        text NOT NULL CHECK (currency IN ('EUR', 'USD', 'TND')),
            is_archived     boolean NOT NULL DEFAULT false,
            created_at      timestamptz NOT NULL,
            updated_at      timestamptz NOT NULL
        )
        """
    )
    op.execute(
        "CREATE INDEX insurance_products_of_owner ON insurance_products (owner_id, created_at DESC)"
    )


def downgrade() -> None:
    op.execute("DROP TABLE insurance_products")
