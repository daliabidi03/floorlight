"""Vitrine des stratégies de la page d'accueil (refonte visuelle 2, ADR-022 D6).

Révision : 0031
Précédente : 0030
Créée le : 2026-10-31

Table `strategy_showcases` : pour un visiteur et pour un utilisateur connecté, le dernier backtest
des stratégies de la bibliothèque sur cinq ans d'un instrument choisi, avec le modèle d'exécution
unique ; recalculé chaque jour par le processus `official-data`, jamais dans une requête.

La source de la Banque mondiale (World Development Indicators) sert aussi l'inflation de chaque
pays (carte de l'économie mondiale) : son nom le dit.
"""

from collections.abc import Sequence

from alembic import op
from sqlalchemy import text

revision: str = "0031"
down_revision: str | None = "0030"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

WORLD_BANK_NAME = (
    "Banque mondiale, World Development Indicators : inflation de chaque pays, croissance du PIB "
    "et chômage (estimation modélisée de l'OIT) de la Tunisie"
)
WORLD_BANK_URL = "https://data.worldbank.org/indicator/FP.CPI.TOTL.ZG"
PREVIOUS_WORLD_BANK_NAME = (
    "Banque mondiale, World Development Indicators : croissance du PIB et chômage (estimation "
    "modélisée de l'OIT) de la Tunisie"
)
PREVIOUS_WORLD_BANK_URL = "https://data.worldbank.org/country/tunisia"


def upgrade() -> None:
    op.execute(
        """
        CREATE TABLE strategy_showcases (
            audience text PRIMARY KEY CHECK (audience IN ('PUBLIC', 'SIGNED_IN')),
            symbol text NOT NULL REFERENCES instruments (symbol) ON DELETE CASCADE,
            currency text NOT NULL,
            first_day date NOT NULL,
            last_day date NOT NULL CHECK (last_day > first_day),
            initial_capital numeric(24, 8) NOT NULL CHECK (initial_capital > 0),
            sources text[] NOT NULL,
            is_synthetic boolean NOT NULL,
            execution_parameters_version integer NOT NULL,
            strategies jsonb NOT NULL,
            computed_at timestamptz NOT NULL
        )
        """
    )
    _rename_world_bank(WORLD_BANK_NAME, WORLD_BANK_URL)


def downgrade() -> None:
    _rename_world_bank(PREVIOUS_WORLD_BANK_NAME, PREVIOUS_WORLD_BANK_URL)
    op.execute("DROP TABLE strategy_showcases")


def _rename_world_bank(name: str, url: str) -> None:
    op.get_bind().execute(
        text("UPDATE data_sources SET name = :name, url = :url WHERE code = 'WORLD_BANK_WDI'"),
        {"name": name, "url": url},
    )
