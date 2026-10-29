"""Courbes de taux officielles du jour, et obligations calculées sur elles (étape 3).

Révision : 0019
Précédente : 0018
Créée le : 2026-10-29

- `official_curves` : la courbe de chaque source officielle, jour par jour (facteurs de
  Nelson-Siegel ajustés sur les taux publiés), avec l'heure de sa récupération. Le code de la
  courbe est celui de sa source (`data_sources`) : Trésor américain, BCE (courbe AAA), Bundesbank.
- Source `BUNDESBANK_YIELD_CURVE` : structure par terme des titres fédéraux allemands, méthode de
  Svensson (« Source: Deutsche Bundesbank », réutilisation libre sans modification).
- Chaque obligation porte sa courbe officielle (`officialCurve`) : le Trésor américain pour les
  bons du Trésor, la Bundesbank pour le Bund, la courbe AAA de la BCE pour l'OAT et le BTP (avec
  leur écart de crédit fixe : aucune source officielle quotidienne et gratuite de leurs taux).
  Le BTA tunisien n'en a pas : il reste simulé.
- Ces sept obligations ont pour fournisseur `OFFICIAL_CURVE` en mode Réel différé : leur prix est
  calculé sur la dernière courbe officielle, et l'écran le dit.
"""

import json
from collections.abc import Sequence

from alembic import op

revision: str = "0019"
down_revision: str | None = "0018"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

BUNDESBANK = (
    "BUNDESBANK_YIELD_CURVE",
    "Deutsche Bundesbank, structure par terme des titres fédéraux (méthode de Svensson)",
    "DATASET",
    "https://www.bundesbank.de/en/statistics/money-and-capital-markets/interest-rates-and-yields",
    "Réutilisation libre, sans modification, avec la mention « Source: Deutsche Bundesbank »",
)

# Obligation → courbe officielle (code de sa source)
OFFICIAL_CURVES = {
    "UST-2028": "US_TREASURY",
    "UST-2031": "US_TREASURY",
    "UST-2035": "US_TREASURY",
    "UST-2055": "US_TREASURY",
    "BUND-2035": "BUNDESBANK_YIELD_CURVE",
    "OAT-2036": "ECB_YIELD_CURVE",
    "BTP-2036": "ECB_YIELD_CURVE",
}


def upgrade() -> None:
    bind = op.get_bind()
    bind.exec_driver_sql(
        "INSERT INTO data_sources (code, name, kind, url, licence) VALUES (%s, %s, %s, %s, %s)",
        BUNDESBANK,
    )
    op.execute(
        """
        CREATE TABLE official_curves (
            curve        text NOT NULL REFERENCES data_sources (code),
            curve_date   date NOT NULL,
            level        double precision NOT NULL,
            slope        double precision NOT NULL,
            curvature    double precision NOT NULL,
            decay_time   double precision NOT NULL CHECK (decay_time > 0),
            retrieved_at timestamptz NOT NULL,
            PRIMARY KEY (curve, curve_date)
        )
        """
    )
    op.execute(
        """
        ALTER TABLE instruments
            DROP CONSTRAINT instruments_quote_provider_check,
            ADD CONSTRAINT instruments_quote_provider_check
                CHECK (quote_provider IN ('YAHOO_FINANCE', 'BCT', 'OFFICIAL_CURVE'))
        """
    )
    for symbol, curve in OFFICIAL_CURVES.items():
        bind.exec_driver_sql(
            "UPDATE instruments SET attributes = attributes || %s::jsonb, "
            "quote_provider = 'OFFICIAL_CURVE', quote_delay_minutes = NULL WHERE symbol = %s",
            (json.dumps({"officialCurve": curve}), symbol),
        )


def downgrade() -> None:
    op.execute(
        "UPDATE instruments SET attributes = attributes - 'officialCurve', quote_provider = NULL "
        "WHERE quote_provider = 'OFFICIAL_CURVE'"
    )
    op.execute(
        """
        ALTER TABLE instruments
            DROP CONSTRAINT instruments_quote_provider_check,
            ADD CONSTRAINT instruments_quote_provider_check
                CHECK (quote_provider IN ('YAHOO_FINANCE', 'BCT'))
        """
    )
    op.execute("DROP TABLE official_curves")
    op.execute("DELETE FROM data_sources WHERE code = 'BUNDESBANK_YIELD_CURVE'")
