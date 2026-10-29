"""Indicateurs officiels relevés chaque heure : zone Tunisie, taux de la Fed du jour, stocks de
pétrole de l'EIA (étape 3, ADR-014 D5).

Révision : 0022
Précédente : 0021
Créée le : 2026-10-29

- `macro_indicators` :
  - nouvelle zone `TN` (Tunisie) ;
  - `observed_on` : jour du dernier chiffre connu d'un mois en cours, lu chaque jour ;
  - `source_updated_on` : date de mise à jour annoncée par la source (l'INS demande de la citer).
- Cinq sources :
  - Fed de New York (EFFR et fourchette cible du FOMC) ;
  - Banque centrale de Tunisie (taux directeur) ;
  - Institut National de la Statistique (inflation) ;
  - Banque mondiale (croissance du PIB, chômage) ;
  - EIA (Weekly Petroleum Status Report).
- `official_reports` : chiffres hebdomadaires d'un rapport officiel, ici les stocks commerciaux
  de pétrole brut des États-Unis, pour les fiches du WTI et du Brent.
- Un instantané relevé le 29/10/2026 : la plateforme montre ces chiffres dès son installation ;
  le processus `official-data` les met à jour toutes les heures.
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0022"
down_revision: str | None = "0021"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

NY_FED_NOTICE = (
    "The Effective Federal Funds Rate is subject to the Terms of Use posted at newyorkfed.org. "
    "The New York Fed is not responsible for publication of the Effective Federal Funds Rate by "
    "Floorlight, does not sanction or endorse any particular republication, and has no "
    "liability for your use."
)
# (code, nom, sorte, adresse, licence, récupération de l'instantané)
SOURCES = [
    (
        "NY_FED_RATES",
        "Federal Reserve Bank of New York : taux effectif des fonds fédéraux (EFFR) et fourchette "
        "cible du FOMC, chaque jour ouvré",
        "MACRO",
        "https://www.newyorkfed.org/markets/reference-rates/effr",
        NY_FED_NOTICE,
        "2026-10-29T09:48:36Z",
    ),
    (
        "BCT_INDICATORS",
        "Banque centrale de Tunisie : taux d'intérêt directeur",
        "MACRO",
        "https://www.bct.gov.tn/bct/siteprod/index.jsp",
        "Conditions d'utilisation de la BCT (termes.pdf, lues le 29/10/2026) : usage "
        "exclusivement personnel ; donnée citée exactement, avec sa source ; usage pédagogique "
        "local, à revoir avant toute mise en ligne (ADR-010 D2)",
        "2026-10-29T09:38:44Z",
    ),
    (
        "INS_TUNISIA",
        "Institut National de la Statistique (Tunisie) : inflation sur un an (indice des prix à "
        "la consommation, base 2015)",
        "MACRO",
        "https://www.ins.tn/statistiques/90",
        "Licence ouverte de l'INS : réutilisation libre, avec la source et la date de dernière "
        "mise à jour",
        "2026-10-29T09:39:13Z",
    ),
    (
        "WORLD_BANK_WDI",
        "Banque mondiale, World Development Indicators : croissance du PIB et chômage "
        "(estimation modélisée de l'OIT) de la Tunisie",
        "MACRO",
        "https://data.worldbank.org/country/tunisia",
        "Licence CC BY 4.0 de la Banque mondiale : réutilisation libre, source citée",
        "2026-10-29T14:48:40Z",
    ),
    (
        "EIA_WPSR",
        "U.S. Energy Information Administration, Weekly Petroleum Status Report (table 1 : stocks)",
        "DATASET",
        "https://www.eia.gov/petroleum/supply/weekly/",
        "Domaine public (gouvernement fédéral des États-Unis) : « Source: U.S. Energy "
        "Information Administration », avec la date de publication",
        "2026-10-29T09:33:09Z",
    ),
]

# Taux directeur de la BCT en fin de mois (tableau statistique PL203260 du site), puis le mois en
# cours lu sur la page d'accueil
TUNISIA_POLICY_RATE = [
    ("2025-01", "0.08"),
    ("2025-02", "0.08"),
    *((f"2025-{month:02d}", "0.075") for month in range(3, 13)),
    *((f"2026-{month:02d}", "0.07") for month in range(1, 10)),
]
TUNISIA_INFLATION = [
    ("2026-01", "0.048"),
    ("2026-02", "0.05"),
    ("2026-03", "0.05"),
    ("2026-04", "0.055"),
    ("2026-05", "0.055"),
    ("2026-06", "0.053"),
    ("2026-07", "0.051"),
    ("2026-08", "0.054"),
    ("2026-09", "0.056"),
]
INS_UPDATED_ON = "2026-10-05"
WORLD_BANK_UPDATED_ON = "2026-10-08"
# (indicateur, année, taux décimal) arrondis comme les observations (8 décimales)
TUNISIA_WORLD_BANK = [
    ("GDP_GROWTH", "2023", "0.00184016"),
    ("GDP_GROWTH", "2024", "0.01614446"),
    ("GDP_GROWTH", "2025", "0.0249311"),
    ("UNEMPLOYMENT", "2023", "0.15106"),
    ("UNEMPLOYMENT", "2024", "0.15341"),
    ("UNEMPLOYMENT", "2025", "0.15108"),
]


def _month_end(period: str) -> str:
    year, month = (int(part) for part in period.split("-"))
    next_year, next_month = (year + 1, 1) if month == 12 else (year, month + 1)
    return f"(DATE '{next_year:04d}-{next_month:02d}-01' - 1)"


def upgrade() -> None:
    bind = op.get_bind()
    op.execute(
        """
        ALTER TABLE macro_indicators
            DROP CONSTRAINT macro_indicators_zone_check,
            ADD CONSTRAINT macro_indicators_zone_check
                CHECK (zone IN ('US', 'EA', 'GB', 'JP', 'CH', 'TN')),
            ADD COLUMN observed_on date,
            ADD COLUMN source_updated_on date
        """
    )
    for code, name, kind, url, licence, retrieved_at in SOURCES:
        bind.exec_driver_sql(
            "INSERT INTO data_sources (code, name, kind, url, licence, retrieved_at) "
            "VALUES (%s, %s, %s, %s, %s, %s)",
            (code, name, kind, url, licence, retrieved_at),
        )
    op.execute(
        """
        CREATE TABLE official_reports (
            report              text NOT NULL CHECK (report ~ '^[A-Z][A-Z_]{1,59}$'),
            period_end          date NOT NULL,
            value               numeric(14, 3) NOT NULL CHECK (value <> 'NaN'),
            unit                text NOT NULL,
            previous_period_end date,
            previous_value      numeric(14, 3) CHECK (previous_value <> 'NaN'),
            source              text NOT NULL REFERENCES data_sources (code),
            retrieved_at        timestamptz NOT NULL,
            PRIMARY KEY (report, period_end)
        )
        """
    )
    insert = (
        "INSERT INTO macro_indicators (zone, kind, frequency, period, period_end, value, source, "
        "observed_on, source_updated_on) VALUES (%s, %s, %s, %s, {end}, %s, %s, %s, %s) "
        "ON CONFLICT (zone, kind, period) DO NOTHING"
    )
    for period, value in TUNISIA_POLICY_RATE:
        bind.exec_driver_sql(
            insert.format(end=_month_end(period)),
            ("TN", "POLICY_RATE", "M", period, value, "BCT_INDICATORS", None, None),
        )
    bind.exec_driver_sql(
        insert.format(end=_month_end("2026-10")),
        ("TN", "POLICY_RATE", "M", "2026-10", "0.07", "BCT_INDICATORS", "2026-10-28", None),
    )
    bind.exec_driver_sql(
        insert.format(end=_month_end("2026-10")),
        ("US", "POLICY_RATE", "M", "2026-10", "0.03875", "NY_FED_RATES", "2026-10-27", None),
    )
    for period, value in TUNISIA_INFLATION:
        bind.exec_driver_sql(
            insert.format(end=_month_end(period)),
            ("TN", "INFLATION", "M", period, value, "INS_TUNISIA", None, INS_UPDATED_ON),
        )
    for kind, year, value in TUNISIA_WORLD_BANK:
        bind.exec_driver_sql(
            insert.format(end=f"DATE '{year}-12-31'"),
            ("TN", kind, "A", year, value, "WORLD_BANK_WDI", None, WORLD_BANK_UPDATED_ON),
        )
    bind.exec_driver_sql(
        "INSERT INTO official_reports (report, period_end, value, unit, previous_period_end, "
        "previous_value, source, retrieved_at) VALUES (%s, %s, %s, %s, %s, %s, %s, %s)",
        (
            "US_COMMERCIAL_CRUDE_STOCKS",
            "2026-10-23",
            "410.625",
            "MILLION_BARRELS",
            "2026-10-16",
            "412.517",
            "EIA_WPSR",
            "2026-10-29T09:33:09Z",
        ),
    )


def downgrade() -> None:
    codes = [code for code, *_ in SOURCES]
    op.execute("DROP TABLE official_reports")
    op.get_bind().exec_driver_sql(
        "DELETE FROM macro_indicators WHERE zone = 'TN' OR source = ANY(%s)", (codes,)
    )
    op.get_bind().exec_driver_sql("DELETE FROM data_sources WHERE code = ANY(%s)", (codes,))
    op.execute(
        """
        ALTER TABLE macro_indicators
            DROP COLUMN source_updated_on,
            DROP COLUMN observed_on,
            DROP CONSTRAINT macro_indicators_zone_check,
            ADD CONSTRAINT macro_indicators_zone_check
                CHECK (zone IN ('US', 'EA', 'GB', 'JP', 'CH'))
        """
    )
