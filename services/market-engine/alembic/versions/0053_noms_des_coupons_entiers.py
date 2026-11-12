"""Les obligations à coupon entier perdent leur virgule orpheline (EXT-90, 12/11/2026).

Révision : 0053
Précédente : 0052
Créée le : 2026-11-12

Le constructeur du catalogue écrivait « Bund 3, % 2056 » pour un coupon de 3,00 % ; il écrit
désormais « Bund 3 % 2056 » (`coupon_text`). Quatre obligations déjà en base sont renommées. Un nom
qu'un administrateur a changé entre-temps n'est pas touché : seul l'ancien nom exact est remplacé.
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0053"
down_revision: str | None = "0052"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

# Symbole : (ancien nom, nouveau nom)
RENAMED: dict[str, tuple[str, str]] = {
    "BUND-2028": ("Bund 2, % 2028", "Bund 2 % 2028"),
    "BUND-2056": ("Bund 3, % 2056", "Bund 3 % 2056"),
    "OLO-2036": ("OLO 3, % 2036", "OLO 3 % 2036"),
    "PGB-2035": ("OT 3, % 2035", "OT 3 % 2035"),
}


def _rename(is_upgrade: bool) -> None:
    connection = op.get_bind()
    for symbol, (old_name, new_name) in RENAMED.items():
        current, wanted = (old_name, new_name) if is_upgrade else (new_name, old_name)
        connection.execute(
            sa.text(
                "UPDATE instruments SET name = :wanted WHERE symbol = :symbol AND name = :current"
            ),
            {"wanted": wanted, "symbol": symbol, "current": current},
        )


def upgrade() -> None:
    _rename(is_upgrade=True)


def downgrade() -> None:
    _rename(is_upgrade=False)
