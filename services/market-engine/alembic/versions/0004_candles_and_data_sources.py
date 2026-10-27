"""Bougies, sources de données et journée de bourse des marchés continus (UI-07, ANA-03).

Révision : 0004
Précédente : 0003
Créée le : 2026-10-27

- `candles` : bougies M1, M5, H1 et D1, par série (LIVE : prix du moteur ; HISTORICAL : historique
  importé ou synthétique ; REPLAY : rejeu en cours). W1 et MN1 sont calculées à partir de D1.
- `data_sources` : chaque source citée à l'écran, avec sa licence et sa date de récupération
  (règle d'or 6).
- `correlation_matrices` : corrélations estimées sur l'historique (remplacent celles par défaut).
- Forex et CME : la journée de bourse commence à 17:00 (New York, Chicago).
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0004"
down_revision: str | None = "0003"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

DATA_SOURCES = [
    (
        "SIMULATED",
        "Moteur de marché Floorlight (mode Simulé)",
        "MODEL",
        None,
        "Données produites par un modèle mathématique (ADR-007 D5)",
    ),
    (
        "SYNTHETIC",
        "Historique synthétique Floorlight",
        "MODEL",
        None,
        "Généré avec une graine fixe, calibré sur la volatilité réelle ; affiché « Synthétique »",
    ),
    (
        "YAHOO_FINANCE",
        "Yahoo Finance (graphique journalier)",
        "DATASET",
        "https://finance.yahoo.com",
        "Conditions d'utilisation de Yahoo : usage personnel ; données téléchargées sur le poste "
        "par task data:download, jamais versionnées ni redistribuées",
    ),
    (
        "US_TREASURY",
        "U.S. Department of the Treasury, Daily Treasury Par Yield Curve Rates",
        "DATASET",
        "https://home.treasury.gov/resource-center/data-chart-center/interest-rates",
        "Domaine public (œuvre du gouvernement fédéral des États-Unis)",
    ),
    (
        "ECB_YIELD_CURVE",
        "Banque centrale européenne, courbe AAA de la zone euro",
        "DATASET",
        "https://data.ecb.europa.eu/data/datasets/YC",
        "Réutilisation libre avec mention de la source (politique de la BCE)",
    ),
    (
        "HISTORICAL_REPLAY",
        "Rejeu de l'historique (mode Rejeu historique)",
        "MODEL",
        None,
        "Clôtures, plus hauts et plus bas réels ; chemin dans la journée reconstruit (pédagogique)",
    ),
    (
        "REAL_DELAYED",
        "Fournisseur de données réelles différées (mode Réel différé)",
        "PROVIDER",
        None,
        "Précisé avec le fournisseur retenu (ADR-007, tranche 6)",
    ),
    (
        "COMPUTED_FROM_CURVE",
        "Prix calculé sur la courbe des taux réelle (Nelson-Siegel)",
        "MODEL",
        None,
        "Prix d'une émission type calculé à partir des taux réels du jour (F-MKT-04, F-MKT-06)",
    ),
]


def upgrade() -> None:
    op.execute(
        """
        UPDATE markets
        SET schedule = jsonb_set(schedule, '{tradingDayStartsAt}', '"17:00"')
        WHERE code IN ('FOREX', 'CME_GLOBEX')
        """
    )
    op.execute(
        """
        CREATE TABLE data_sources (
            code         text PRIMARY KEY CHECK (code ~ '^[A-Z][A-Z_]{1,39}$'),
            name         text NOT NULL,
            kind         text NOT NULL
                CHECK (kind IN ('MODEL', 'DATASET', 'PROVIDER', 'RSS', 'MACRO')),
            url          text,
            licence      text NOT NULL,
            retrieved_at timestamptz
        )
        """
    )
    for code, name, kind, url, licence in DATA_SOURCES:
        op.get_bind().exec_driver_sql(
            "INSERT INTO data_sources (code, name, kind, url, licence) VALUES (%s, %s, %s, %s, %s)",
            (code, name, kind, url, licence),
        )
    op.execute(
        """
        CREATE TABLE candles (
            symbol    text NOT NULL REFERENCES instruments (symbol),
            timeframe text NOT NULL CHECK (timeframe IN ('M1', 'M5', 'H1', 'D1')),
            series    text NOT NULL CHECK (series IN ('LIVE', 'HISTORICAL', 'REPLAY')),
            open_time timestamptz NOT NULL,
            open      numeric(24, 10) NOT NULL,
            high      numeric(24, 10) NOT NULL,
            low       numeric(24, 10) NOT NULL,
            close     numeric(24, 10) NOT NULL,
            volume    bigint NOT NULL DEFAULT 0 CHECK (volume >= 0),
            source    text NOT NULL REFERENCES data_sources (code),
            PRIMARY KEY (symbol, timeframe, series, open_time),
            CHECK (low <= open AND low <= close AND high >= open AND high >= close)
        )
        """
    )
    op.execute(
        """
        CREATE TABLE correlation_matrices (
            id             integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
            drivers        jsonb NOT NULL,
            matrix         jsonb NOT NULL,
            estimated_from date NOT NULL,
            estimated_to   date NOT NULL,
            observations   integer NOT NULL CHECK (observations > 0),
            created_at     timestamptz NOT NULL DEFAULT now(),
            is_active      boolean NOT NULL DEFAULT true
        )
        """
    )


def downgrade() -> None:
    op.execute("DROP TABLE correlation_matrices")
    op.execute("DROP TABLE candles")
    op.execute("DROP TABLE data_sources")
    op.execute("UPDATE markets SET schedule = schedule - 'tradingDayStartsAt'")
