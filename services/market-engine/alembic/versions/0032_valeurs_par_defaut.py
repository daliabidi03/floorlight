"""Valeur par défaut de chaque paramètre des modèles de prix (refonte 2, ADR-022 D11).

Révision : 0032
Précédente : 0031
Créée le : 2026-11-02

L'écran des paramètres de simulation montre, à côté de chaque réglage, sa valeur par défaut, et
« Réinitialiser » la rétablit. Cette valeur est celle que l'instrument ou la courbe a reçue à sa
création (catalogue des migrations, ou ajout par l'administrateur) :
- `simulation_parameters.default_parameters` : les paramètres du modèle de chaque instrument ;
- `curve_parameters.default_parameters` : la dynamique de la courbe des taux de chaque devise.

Recopiées ici depuis les valeurs en base : sur une base neuve, ce sont exactement celles du
catalogue ; les parcours de test rétablissent toujours les valeurs qu'ils changent.
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0032"
down_revision: str | None = "0031"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute("ALTER TABLE simulation_parameters ADD COLUMN default_parameters jsonb")
    op.execute("UPDATE simulation_parameters SET default_parameters = parameters")
    op.execute("ALTER TABLE simulation_parameters ALTER COLUMN default_parameters SET NOT NULL")
    op.execute("ALTER TABLE curve_parameters ADD COLUMN default_parameters jsonb")
    op.execute(
        """
        UPDATE curve_parameters SET default_parameters = jsonb_build_object(
            'meanReversion', mean_reversion,
            'levelVolatility', level_volatility,
            'slopeVolatility', slope_volatility,
            'curvatureVolatility', curvature_volatility
        )
        """
    )
    op.execute("ALTER TABLE curve_parameters ALTER COLUMN default_parameters SET NOT NULL")


def downgrade() -> None:
    op.execute("ALTER TABLE curve_parameters DROP COLUMN default_parameters")
    op.execute("ALTER TABLE simulation_parameters DROP COLUMN default_parameters")
