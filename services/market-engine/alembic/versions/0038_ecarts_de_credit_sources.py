"""Écarts de crédit : chacun vient d'une donnée officielle, dite à l'écran (ADR-034).

Révision : 0038
Précédente : 0037
Créée le : 2026-11-06

L'OAT-2036 et le BTP-2036 gardaient l'écart réglé à la main au début du projet (75 et 89 points de
base), sans source. Ils prennent celui des autres obligations de leur État, tiré des statistiques
de convergence de la BCE : le taux à 10 ans du pays moins celui de l'Allemagne. Toutes les sources
passent en français pour l'écran. L'historique calculé suit à la prochaine `task data:import`.
"""

import re
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

from app.domain.official_curve import spread_source_text

revision: str = "0038"
down_revision: str | None = "0037"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

# Chaque obligation sans source, et une obligation du même État qui en a une
SAME_ISSUER = {"OAT-2036": "OAT-2031", "BTP-2036": "BTP-2031"}
ENGLISH_NOTE = re.compile(
    r"^Estimé : taux à 10 ans (?P<country>[\d.]+) % moins celui de l'Allemagne "
    r"(?P<germany>[\d.]+) %, BCE \(statistiques de convergence\), (?P<month>\d{4}-\d{2})$"
)


def upgrade() -> None:
    connection = op.get_bind()
    for symbol, model in SAME_ISSUER.items():
        connection.execute(
            sa.text(
                """
                UPDATE instruments AS bond
                SET attributes = bond.attributes || jsonb_build_object(
                    'creditSpreadBps', model.attributes -> 'creditSpreadBps',
                    'creditSpreadSource', model.attributes -> 'creditSpreadSource'
                )
                FROM instruments AS model
                WHERE bond.symbol = :symbol AND model.symbol = :model
                """
            ),
            {"symbol": symbol, "model": model},
        )
    rows = connection.execute(
        sa.text(
            "SELECT symbol, attributes ->> 'creditSpreadSource' FROM instruments "
            "WHERE attributes ? 'creditSpreadSource'"
        )
    ).all()
    for symbol, note in rows:
        match = ENGLISH_NOTE.match(note)
        if match is not None:
            connection.execute(
                sa.text(
                    """
                    UPDATE instruments
                    SET attributes = attributes
                        || jsonb_build_object('creditSpreadSource', CAST(:note AS text))
                    WHERE symbol = :symbol
                    """
                ),
                {
                    "symbol": symbol,
                    "note": spread_source_text(
                        float(match["country"]), float(match["germany"]), match["month"]
                    ),
                },
            )


def downgrade() -> None:
    """Rien à défaire : l'ancien écart manuel n'avait pas de source."""
