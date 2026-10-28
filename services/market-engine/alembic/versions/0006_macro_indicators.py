"""Indicateurs macroéconomiques des zones des devises (UI-06, ANA-02, ADR-007 D14).

Révision : 0006
Précédente : 0005
Créée le : 2026-10-28

- `macro_indicators` : taux directeur, inflation, chômage et croissance du PIB, en taux décimaux
  (0.03875 = 3,875 %), pour les États-Unis, la zone euro, le Royaume-Uni, le Japon et la Suisse ;
- trois sources citées à l'écran (BRI, OCDE, BCE) ;
- un instantané : les deux derniers chiffres publiés de chaque indicateur, récupérés le
  28/10/2026 à 01:00 UTC. La plateforme les affiche sans téléchargement ; `task data:download`
  puis `task data:import` les remplacent par l'historique complet depuis 2007.
"""

import calendar
from collections.abc import Sequence
from datetime import date
from decimal import Decimal

from alembic import op

revision: str = "0006"
down_revision: str | None = "0005"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

SNAPSHOT_RETRIEVED_AT = "2026-10-28T01:00:00Z"
MONTHS_PER_QUARTER = 3
PERCENT = 100

MACRO_SOURCES = [
    (
        "BIS_STATISTICS",
        "Banque des règlements internationaux (BRI), taux directeurs et prix à la consommation",
        "https://data.bis.org",
        "Conditions d'utilisation des statistiques de la BRI : réutilisation libre en citant "
        "la BRI comme source",
    ),
    (
        "OECD_DATA",
        "OCDE, Data Explorer : taux de chômage et croissance du PIB",
        "https://data-explorer.oecd.org",
        "Accès ouvert de l'OCDE (licence CC BY 4.0 par défaut depuis le 01/07/2024) : citation de "
        "la source obligatoire",
    ),
    (
        "ECB_DATA",
        "Banque centrale européenne, portail de données : chômage et PIB de la zone euro",
        "https://data.ecb.europa.eu",
        "Réutilisation libre avec mention de la source (politique de la BCE)",
    ),
]

# (zone, indicateur, fréquence, période, valeur publiée en %, source) : extraits des fichiers
# récupérés, arrondis à 6 décimales. Enregistrés en taux décimaux, comme tous les taux du code.
SNAPSHOT = [
    ("US", "POLICY_RATE", "M", "2026-08", "3.625", "BIS_STATISTICS"),
    ("US", "POLICY_RATE", "M", "2026-09", "3.875", "BIS_STATISTICS"),
    ("EA", "POLICY_RATE", "M", "2026-08", "2.25", "BIS_STATISTICS"),
    ("EA", "POLICY_RATE", "M", "2026-09", "2.5", "BIS_STATISTICS"),
    ("GB", "POLICY_RATE", "M", "2026-08", "3.75", "BIS_STATISTICS"),
    ("GB", "POLICY_RATE", "M", "2026-09", "3.75", "BIS_STATISTICS"),
    ("JP", "POLICY_RATE", "M", "2026-08", "1.0", "BIS_STATISTICS"),
    ("JP", "POLICY_RATE", "M", "2026-09", "1.25", "BIS_STATISTICS"),
    ("CH", "POLICY_RATE", "M", "2026-08", "0.0", "BIS_STATISTICS"),
    ("CH", "POLICY_RATE", "M", "2026-09", "0.0", "BIS_STATISTICS"),
    ("US", "INFLATION", "M", "2026-07", "3.364825", "BIS_STATISTICS"),
    ("US", "INFLATION", "M", "2026-08", "3.396548", "BIS_STATISTICS"),
    ("EA", "INFLATION", "M", "2026-07", "2.942874", "BIS_STATISTICS"),
    ("EA", "INFLATION", "M", "2026-08", "3.248577", "BIS_STATISTICS"),
    ("GB", "INFLATION", "M", "2026-07", "2.805755", "BIS_STATISTICS"),
    ("GB", "INFLATION", "M", "2026-08", "3.086863", "BIS_STATISTICS"),
    ("JP", "INFLATION", "M", "2026-06", "1.701702", "BIS_STATISTICS"),
    ("JP", "INFLATION", "M", "2026-07", "1.898102", "BIS_STATISTICS"),
    ("CH", "INFLATION", "M", "2026-07", "0.354234", "BIS_STATISTICS"),
    ("CH", "INFLATION", "M", "2026-08", "0.807246", "BIS_STATISTICS"),
    ("US", "UNEMPLOYMENT", "M", "2026-08", "4.1", "OECD_DATA"),
    ("US", "UNEMPLOYMENT", "M", "2026-09", "4.2", "OECD_DATA"),
    ("EA", "UNEMPLOYMENT", "M", "2026-07", "6.5", "ECB_DATA"),
    ("EA", "UNEMPLOYMENT", "M", "2026-08", "6.5", "ECB_DATA"),
    ("GB", "UNEMPLOYMENT", "M", "2026-06", "4.9", "OECD_DATA"),
    ("GB", "UNEMPLOYMENT", "M", "2026-07", "4.7", "OECD_DATA"),
    ("JP", "UNEMPLOYMENT", "M", "2026-07", "2.4", "OECD_DATA"),
    ("JP", "UNEMPLOYMENT", "M", "2026-08", "2.5", "OECD_DATA"),
    ("CH", "UNEMPLOYMENT", "Q", "2026-Q1", "5.066556", "OECD_DATA"),
    ("CH", "UNEMPLOYMENT", "Q", "2026-Q2", "5.032409", "OECD_DATA"),
    ("US", "GDP_GROWTH", "Q", "2026-Q1", "2.639173", "OECD_DATA"),
    ("US", "GDP_GROWTH", "Q", "2026-Q2", "2.191575", "OECD_DATA"),
    ("EA", "GDP_GROWTH", "Q", "2025-Q4", "1.065884", "ECB_DATA"),
    ("EA", "GDP_GROWTH", "Q", "2026-Q1", "0.488933", "ECB_DATA"),
    ("GB", "GDP_GROWTH", "Q", "2026-Q1", "0.842683", "OECD_DATA"),
    ("GB", "GDP_GROWTH", "Q", "2026-Q2", "1.372599", "OECD_DATA"),
    ("JP", "GDP_GROWTH", "Q", "2026-Q1", "0.48884", "OECD_DATA"),
    ("JP", "GDP_GROWTH", "Q", "2026-Q2", "0.726654", "OECD_DATA"),
    ("CH", "GDP_GROWTH", "Q", "2026-Q1", "0.716614", "OECD_DATA"),
    ("CH", "GDP_GROWTH", "Q", "2026-Q2", "2.632421", "OECD_DATA"),
]


def upgrade() -> None:
    op.execute(
        """
        CREATE TABLE macro_indicators (
            zone       text NOT NULL CHECK (zone IN ('US', 'EA', 'GB', 'JP', 'CH')),
            kind       text NOT NULL
                CHECK (kind IN ('POLICY_RATE', 'INFLATION', 'UNEMPLOYMENT', 'GDP_GROWTH')),
            frequency  text NOT NULL CHECK (frequency IN ('M', 'Q', 'A')),
            period     text NOT NULL CHECK (period ~ '^[0-9]{4}(-[0-9]{2}|-Q[1-4])?$'),
            period_end date NOT NULL,
            value      numeric(12, 8) NOT NULL CHECK (value <> 'NaN'),
            source     text NOT NULL REFERENCES data_sources (code),
            PRIMARY KEY (zone, kind, period)
        )
        """
    )
    for code, name, url, licence in MACRO_SOURCES:
        op.get_bind().exec_driver_sql(
            "INSERT INTO data_sources (code, name, kind, url, licence, retrieved_at) "
            "VALUES (%s, %s, 'MACRO', %s, %s, %s)",
            (code, name, url, licence, SNAPSHOT_RETRIEVED_AT),
        )
    for zone, kind, frequency, period, value, source in SNAPSHOT:
        op.get_bind().exec_driver_sql(
            "INSERT INTO macro_indicators "
            "(zone, kind, frequency, period, period_end, value, source) "
            "VALUES (%s, %s, %s, %s, %s, %s, %s)",
            (zone, kind, frequency, period, _period_end(period), Decimal(value) / PERCENT, source),
        )


def downgrade() -> None:
    op.execute("DROP TABLE macro_indicators")
    op.execute("DELETE FROM data_sources WHERE kind = 'MACRO'")


def _period_end(period: str) -> date:
    """Dernier jour de la période (« 2026-09 », « 2026-Q2 ») : la migration reste indépendante
    du code de l'application, qui peut évoluer après elle."""
    if "-Q" in period:
        year, quarter = period.split("-Q")
        month = int(quarter) * MONTHS_PER_QUARTER
    else:
        year, month_text = period.split("-")
        month = int(month_text)
    return date(int(year), month, calendar.monthrange(int(year), month)[1])
