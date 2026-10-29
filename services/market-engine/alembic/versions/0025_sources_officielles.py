"""Sources officielles citées au pied de la page d'accueil (ADR-015 D7).

Révision : 0025
Précédente : 0024
Créée le : 2026-10-29

- `data_sources.is_official` : la source est une institution publique (banque centrale, office
  statistique, administration, organisation internationale) ou le dépôt réglementaire de rapports
  financiers. Les fournisseurs privés, la presse, les modèles de Floorlight et les fonds de carte
  n'en sont pas.
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0025"
down_revision: str | None = "0024"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

OFFICIAL_SOURCES = [
    "BCT_INDICATORS",
    "BCT_RATES",
    "BEA_CALENDAR",
    "BIS_STATISTICS",
    "BUNDESBANK_YIELD_CURVE",
    "ECB_CALENDAR",
    "ECB_DATA",
    "ECB_YIELD_CURVE",
    "EIA_WPSR",
    "ESEF_FILINGS",
    "EUROSTAT_CALENDAR",
    "FOMC_CALENDAR",
    "INS_CALENDAR",
    "INS_TUNISIA",
    "NY_FED_RATES",
    "OECD_DATA",
    "SEC_EDGAR",
    "SNB_CALENDAR",
    "US_TREASURY",
    "WORLD_BANK_WDI",
]


def upgrade() -> None:
    op.execute("ALTER TABLE data_sources ADD COLUMN is_official boolean NOT NULL DEFAULT false")
    op.get_bind().execute(
        sa.text("UPDATE data_sources SET is_official = true WHERE code = ANY(:codes)"),
        {"codes": OFFICIAL_SOURCES},
    )


def downgrade() -> None:
    op.execute("ALTER TABLE data_sources DROP COLUMN is_official")
