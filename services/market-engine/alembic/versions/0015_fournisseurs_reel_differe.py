"""Fournisseurs du mode Réel différé, délai publié par place, Réel différé par défaut (ADR-010).

Révision : 0015
Précédente : 0014
Créée le : 2026-10-28

- `quote_provider` : qui fournit les cotations réelles de l'instrument. Yahoo Finance pour tout
  instrument qui y a un symbole ; la Banque centrale de Tunisie pour USD/TND et EUR/TND (cours
  officiel du jour) ; aucun pour les obligations et le TUNINDEX, toujours simulés.
- `quote_delay_minutes` : délai que Yahoo publie pour la place (page d'aide « Exchanges and data
  providers on Yahoo Finance », relevée le 28/10/2026) ; 0 = temps réel ; vide quand la page ne
  donne pas la place (NYSE, indices STOXX) ou pour la BCT (un cours par jour).
- Source citée : « Banque centrale de Tunisie, cours moyens des devises ».
- Mode par défaut : Réel différé (demande de l'utilisateur du 28/10/2026), avec repli automatique
  sur le Simulé. Une installation où un administrateur a déjà choisi un mode le garde.
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0015"
down_revision: str | None = "0014"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

# Délai publié par Yahoo, par place (minutes)
YAHOO_DELAY_MINUTES = {
    "NASDAQ": 0,
    "EURONEXT_PARIS": 15,
    "EURONEXT_AMSTERDAM": 15,
    "XETRA": 15,
    "SIX": 30,
    "TSE": 20,
    "HKEX": 15,
    "TWSE": 20,
    "KRX": 20,
    "NSE": 0,
    "SAO_PAULO": 15,
    # NYMEX (pétrole, gaz) et COMEX (métaux)
    "CME_GLOBEX": 30,
    "CBOT_GRAINS": 10,
    "ICE_US_COFFEE": 30,
    "ICE_US_SUGAR": 30,
    "FOREX": 0,
}
# Indices S&P : temps réel chez Yahoo ; Euro Stoxx 50 : non précisé
INDEX_DELAY_MINUTES = {"SPX": 0}
BCT_PAIRS = ("USDTND", "EURTND")

BCT_SOURCE = (
    "BCT_RATES",
    "Banque centrale de Tunisie, cours moyens des devises cotées en dinar (marché interbancaire)",
    "PROVIDER",
    "https://www.bct.gov.tn/bct/siteprod/cours.jsp",
    "Donnée publique officielle, publiée chaque jour ouvré ; aucune clause de réutilisation "
    "publiée (vérifié le 28/10/2026) : source citée, cours jamais redistribués hors de Floorlight",
)


def upgrade() -> None:
    connection = op.get_bind()
    op.execute(
        """
        ALTER TABLE instruments
            ADD COLUMN quote_provider      text CHECK (quote_provider IN ('YAHOO_FINANCE', 'BCT')),
            ADD COLUMN quote_delay_minutes integer CHECK (quote_delay_minutes >= 0),
            ADD CONSTRAINT instruments_quote_delay_needs_provider
                CHECK (quote_provider IS NOT NULL OR quote_delay_minutes IS NULL)
        """
    )
    op.execute(
        "UPDATE instruments SET quote_provider = 'YAHOO_FINANCE' WHERE history_symbol IS NOT NULL"
    )
    for market, minutes in YAHOO_DELAY_MINUTES.items():
        connection.exec_driver_sql(
            "UPDATE instruments SET quote_delay_minutes = %s "
            "WHERE quote_provider = 'YAHOO_FINANCE' AND market_code = %s "
            "AND asset_class <> 'INDEX'",
            (minutes, market),
        )
    for symbol, minutes in INDEX_DELAY_MINUTES.items():
        connection.exec_driver_sql(
            "UPDATE instruments SET quote_delay_minutes = %s WHERE symbol = %s", (minutes, symbol)
        )
    connection.exec_driver_sql(
        "UPDATE instruments SET quote_provider = 'BCT', quote_delay_minutes = NULL "
        "WHERE symbol = ANY(%s)",
        (list(BCT_PAIRS),),
    )
    connection.exec_driver_sql(
        "INSERT INTO data_sources (code, name, kind, url, licence) VALUES (%s, %s, %s, %s, %s)",
        BCT_SOURCE,
    )
    op.execute(
        """
        UPDATE data_sources SET
            name = 'Yahoo Finance et Banque centrale de Tunisie (mode Réel différé)',
            licence = 'Yahoo : conditions d''utilisation restrictives (collecte automatisée et '
                || 'rediffusion interdites sans accord, ADR-010) ; usage pédagogique, cotations '
                || 'différées selon la place, jamais redistribuées. BCT : donnée publique '
                || 'officielle, source citée'
        WHERE code = 'REAL_DELAYED'
        """
    )
    op.execute("ALTER TABLE engine_settings ALTER COLUMN mode SET DEFAULT 'REAL_DELAYED'")
    # Installation jamais réglée par un administrateur : elle passe au nouveau mode par défaut
    op.execute(
        """
        UPDATE engine_settings SET mode = 'REAL_DELAYED', version = version + 1,
            updated_at = now()
        WHERE updated_by IS NULL AND mode = 'SIMULATED'
        """
    )


def downgrade() -> None:
    op.execute("ALTER TABLE engine_settings ALTER COLUMN mode SET DEFAULT 'SIMULATED'")
    op.execute(
        """
        UPDATE data_sources SET
            name = 'Yahoo Finance, cotations différées (mode Réel différé)',
            licence = 'Conditions d''utilisation de Yahoo : usage personnel et pédagogique ; '
                || 'cotations différées selon la place, interrogées une fois par minute, '
                || 'jamais redistribuées'
        WHERE code = 'REAL_DELAYED'
        """
    )
    op.execute("DELETE FROM data_sources WHERE code = 'BCT_RATES'")
    op.execute(
        "ALTER TABLE instruments DROP CONSTRAINT instruments_quote_delay_needs_provider, "
        "DROP COLUMN quote_delay_minutes, DROP COLUMN quote_provider"
    )
