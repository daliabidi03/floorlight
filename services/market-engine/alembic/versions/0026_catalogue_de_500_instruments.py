"""Catalogue élargi : constituants des grands indices, devises, matières premières, indices,
obligations (étape D, ADR-016).

Révision : 0026
Précédente : 0025
Créée le : 2026-10-30

- Neuf places : Londres, Milan, Madrid, Bruxelles, Helsinki, Cboe BZX, et trois marchés d'ICE
  Futures U.S. (cacao, coton, jus d'orange) ; horaires et jours fermés dans
  `alembic/data/calendriers_nouvelles_places_2026_2027.json`.
- Les instruments et leurs données de départ viennent de `alembic/data/catalogue_elargi.json`,
  écrit par `task data:catalogue` (sources citées dans le fichier et dans `alembic/data/README.md`).
- Colonne `sector` : un des 11 secteurs communs (ADR-016 D3), pour les actions.
- Tables `index_lists` et `index_members` : de quelles listes d'indices chaque action fait partie.
- Les instruments déjà au catalogue gardent leur symbole, leur prix et leurs paramètres ; ils
  reçoivent leur secteur commun, leurs identifiants (ISIN, LEI, site officiel) et leurs indices.
"""

import json
from collections.abc import Sequence
from pathlib import Path
from typing import Any

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import JSONB

revision: str = "0026"
down_revision: str | None = "0025"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

DATA = Path(__file__).parent.parent / "data"
CATALOGUE_FILE = DATA / "catalogue_elargi.json"
CALENDARS_FILE = DATA / "calendriers_nouvelles_places_2026_2027.json"
SECTORS = (
    "ENERGY",
    "MATERIALS",
    "INDUSTRIALS",
    "CONSUMER_DISCRETIONARY",
    "CONSUMER_STAPLES",
    "HEALTH_CARE",
    "FINANCIALS",
    "INFORMATION_TECHNOLOGY",
    "COMMUNICATION_SERVICES",
    "UTILITIES",
    "REAL_ESTATE",
)
WEEKDAYS = ("MON", "TUE", "WED", "THU", "FRI")
IDENTITY_KEYS = ("isin", "lei", "officialWebsite", "wikidataItem", "cik", "sectorSource")
CLASS_ORDER = ("EQUITY", "BOND", "COMMODITY", "FOREX", "INDEX")

# Villes : Natural Earth, Populated Places 1:10m v5.1.2 (domaine public), relevées le 30/10/2026
# (colonnes `latitude` et `longitude`, arrondies comme celles de la migration 0018)
NEW_MARKETS: tuple[tuple[str, str, str, str, float, float, str], ...] = (
    ("LSE", "London Stock Exchange", "Europe/London", "Londres", 51.5019, -0.1187, "FTSE100"),
    (
        "BORSA_ITALIANA",
        "Euronext Milan (Borsa Italiana)",
        "Europe/Rome",
        "Milan",
        45.4719,
        9.2031,
        "FTSEMIB",
    ),
    ("BME", "Bolsa de Madrid (BME)", "Europe/Madrid", "Madrid", 40.4020, -3.6853, "IBEX35"),
    (
        "EURONEXT_BRUSSELS",
        "Euronext Bruxelles",
        "Europe/Brussels",
        "Bruxelles",
        50.8353,
        4.3314,
        "BEL20",
    ),
    (
        "NASDAQ_HELSINKI",
        "Nasdaq Helsinki",
        "Europe/Helsinki",
        "Helsinki",
        60.1775,
        24.9322,
        "NOKIA",
    ),
    (
        "CBOE_BZX",
        "Cboe BZX (actions américaines)",
        "America/New_York",
        "Chicago",
        41.8319,
        -87.7520,
        "VIX",
    ),
    (
        "ICE_US_COCOA",
        "ICE Futures U.S., cacao",
        "America/New_York",
        "New York",
        40.7519,
        -73.9820,
        "CC",
    ),
    (
        "ICE_US_COTTON",
        "ICE Futures U.S., coton n° 2",
        "America/New_York",
        "New York",
        40.7519,
        -73.9820,
        "CT",
    ),
    (
        "ICE_US_OJ",
        "ICE Futures U.S., jus d'orange (FCOJ-A)",
        "America/New_York",
        "New York",
        40.7519,
        -73.9820,
        "OJ",
    ),
)


# Ordre des places à l'écran : par région, chaque nouvelle place près de ses voisines
MARKET_ORDER = (
    "NYSE",
    "NASDAQ",
    "CBOE_BZX",
    "EURONEXT_PARIS",
    "EURONEXT_AMSTERDAM",
    "EURONEXT_BRUSSELS",
    "XETRA",
    "BORSA_ITALIANA",
    "BME",
    "LSE",
    "SIX",
    "NASDAQ_HELSINKI",
    "TSE",
    "HKEX",
    "TWSE",
    "KRX",
    "NSE",
    "SAO_PAULO",
    "BVMT",
    "CME_GLOBEX",
    "CBOT_GRAINS",
    "ICE_US_COFFEE",
    "ICE_US_SUGAR",
    "ICE_US_COCOA",
    "ICE_US_COTTON",
    "ICE_US_OJ",
    "FOREX",
    "BONDS_US",
    "BONDS_EUR",
    "BONDS_TND",
)


def weekday_windows(opens: str, closes: str, pre_open_minutes: int) -> list[dict[str, object]]:
    return [
        {"opens": f"{day} {opens}", "closes": f"{day} {closes}", "preOpenMinutes": pre_open_minutes}
        for day in WEEKDAYS
    ]


def overnight_windows(opens: str, closes: str, pre_open_minutes: int) -> list[dict[str, object]]:
    """Séance du soir au lendemain, du dimanche soir au vendredi (coton d'ICE)."""
    evenings = ("SUN", "MON", "TUE", "WED", "THU")
    return [
        {
            "opens": f"{evening} {opens}",
            "closes": f"{morning} {closes}",
            "preOpenMinutes": pre_open_minutes if evening == "SUN" else 0,
        }
        for evening, morning in zip(evenings, WEEKDAYS, strict=True)
    ]


# Horaires : `exchange_calendars` 4.13.2 pour les places d'actions ; pages des contrats d'ICE
# Futures U.S. pour le cacao, le coton et le jus d'orange (lues le 30/10/2026)
WINDOWS: dict[str, list[dict[str, object]]] = {
    "LSE": weekday_windows("08:00", "16:30", 10),
    "BORSA_ITALIANA": weekday_windows("09:00", "17:30", 60),
    "BME": weekday_windows("09:00", "17:30", 30),
    "EURONEXT_BRUSSELS": weekday_windows("09:00", "17:30", 105),
    "NASDAQ_HELSINKI": weekday_windows("10:00", "18:30", 15),
    "CBOE_BZX": weekday_windows("09:30", "16:00", 0),
    "ICE_US_COCOA": weekday_windows("04:45", "13:30", 0),
    "ICE_US_COTTON": overnight_windows("21:00", "14:20", 90),
    "ICE_US_OJ": weekday_windows("08:00", "14:00", 0),
}


def _calendar(calendar: dict[str, Any]) -> dict[str, object]:
    return {
        "closedDates": calendar["closedDates"],
        "earlyCloses": calendar["earlyCloses"],
        "calendarSource": calendar["source"],
        "calendarUntil": calendar["until"],
    }


def _insert_markets(connection: sa.Connection, calendars: dict[str, Any]) -> None:
    last_order = connection.execute(sa.text("SELECT max(display_order) FROM markets")).scalar_one()
    for offset, (code, name, timezone, city, latitude, longitude, _) in enumerate(
        NEW_MARKETS, start=1
    ):
        connection.execute(
            sa.text(
                "INSERT INTO markets (code, name, timezone, schedule, display_order, city, "
                "latitude, longitude) VALUES (:code, :name, :timezone, CAST(:schedule AS jsonb), "
                ":display_order, :city, :latitude, :longitude)"
            ),
            {
                "code": code,
                "name": name,
                "timezone": timezone,
                "schedule": json.dumps(
                    {"windows": WINDOWS[code], **_calendar(calendars[code])}, ensure_ascii=False
                ),
                "display_order": last_order + offset,
                "city": city,
                "latitude": latitude,
                "longitude": longitude,
            },
        )


# Obligations : par pays émetteur (États-Unis, Allemagne, puis zone euro et Tunisie), puis échéance
BOND_COUNTRY_ORDER = ("US", "DE", "FR", "IT", "ES", "NL", "BE", "AT", "PT", "IE", "FI", "GR", "TN")


def _sort_key(row: dict[str, Any]) -> tuple[int, int, int, str]:
    """Ordre à l'écran des nouveaux instruments, après ceux d'origine : classe d'actif, place
    (dans l'ordre des places), puis pays et échéance d'une obligation, nom des autres."""
    attributes = row["attributes"]
    if row["assetClass"] == "BOND":
        country = BOND_COUNTRY_ORDER.index(attributes["issuerCountry"])
        detail = attributes["maturityDate"]
    else:
        country = 0
        detail = row["name"].casefold()
    return (
        CLASS_ORDER.index(row["assetClass"]),
        MARKET_ORDER.index(row["marketCode"]),
        country,
        detail,
    )


def _insert_instruments(connection: sa.Connection, rows: list[dict[str, Any]]) -> None:
    last_order = connection.execute(
        sa.text("SELECT max(display_order) FROM instruments")
    ).scalar_one()
    instruments = sa.table(
        "instruments",
        sa.column("symbol"),
        sa.column("name"),
        sa.column("asset_class"),
        sa.column("market_code"),
        sa.column("currency"),
        sa.column("tick_size", sa.Numeric),
        sa.column("lot_size", sa.Numeric),
        sa.column("description"),
        sa.column("attributes", JSONB),
        sa.column("history_symbol"),
        sa.column("reference_price", sa.Numeric),
        sa.column("reference_price_as_of", sa.Date),
        sa.column("reference_price_source"),
        sa.column("provider_price_scale", sa.Numeric),
        sa.column("quote_provider"),
        sa.column("quote_delay_minutes", sa.Integer),
        sa.column("sector"),
        sa.column("display_order"),
    )
    ordered = sorted(rows, key=_sort_key)
    op.bulk_insert(
        instruments,
        [
            {
                "symbol": row["symbol"],
                "name": row["name"],
                "asset_class": row["assetClass"],
                "market_code": row["marketCode"],
                "currency": row["currency"],
                "tick_size": row["tickSize"],
                "lot_size": "1",
                "description": row["description"],
                "attributes": {
                    **row["attributes"],
                    **{key: row[key] for key in IDENTITY_KEYS if row.get(key)},
                },
                "history_symbol": row["historySymbol"],
                "reference_price": row["referencePrice"],
                "reference_price_as_of": row["referencePriceAsOf"],
                "reference_price_source": row["referencePriceSource"],
                "provider_price_scale": row["providerPriceScale"],
                "quote_provider": row["quoteProvider"],
                "quote_delay_minutes": row["quoteDelayMinutes"],
                "sector": row.get("sector"),
                "display_order": last_order + position,
            }
            for position, row in enumerate(ordered, start=1)
        ],
    )
    parameters = sa.table(
        "simulation_parameters",
        sa.column("symbol"),
        sa.column("model"),
        sa.column("parameters", JSONB),
    )
    op.bulk_insert(
        parameters,
        [
            {"symbol": row["symbol"], "model": row["model"], "parameters": row["parameters"]}
            for row in ordered
        ],
    )


def _complete_existing(connection: sa.Connection, updates: list[dict[str, Any]]) -> None:
    """Secteur commun et identifiants ; l'activité détaillée (`attributes.sector`) reste."""
    for update in updates:
        identity = {key: update[key] for key in IDENTITY_KEYS if update.get(key)}
        connection.execute(
            sa.text(
                "UPDATE instruments SET sector = :sector, "
                "attributes = attributes || CAST(:identity AS jsonb) WHERE symbol = :symbol"
            ),
            {
                "sector": update["sector"],
                "identity": json.dumps(identity, ensure_ascii=False),
                "symbol": update["symbol"],
            },
        )


def _insert_memberships(
    connection: sa.Connection, lists: list[dict[str, Any]], rows: list[dict[str, Any]]
) -> None:
    for item in lists:
        connection.execute(
            sa.text(
                "INSERT INTO index_lists (code, name, source_url, member_count) "
                "VALUES (:code, :name, :url, :count)"
            ),
            item,
        )
    members = [
        {"index_code": code, "symbol": row["symbol"]}
        for row in rows
        for code in row.get("indexMemberships", [])
    ]
    op.bulk_insert(sa.table("index_members", sa.column("index_code"), sa.column("symbol")), members)


def upgrade() -> None:
    catalogue = json.loads(CATALOGUE_FILE.read_text(encoding="utf-8"))
    calendars = json.loads(CALENDARS_FILE.read_text(encoding="utf-8"))["markets"]
    connection = op.get_bind()

    sectors = ", ".join(f"'{sector}'" for sector in SECTORS)
    # Liste constante de ce fichier : aucune entrée extérieure dans la requête
    op.execute(f"ALTER TABLE instruments ADD COLUMN sector text CHECK (sector IN ({sectors}))")
    op.execute("CREATE INDEX instruments_sector_idx ON instruments (sector)")
    # Le catalogue d'origine reste celui du bandeau des cotations : 62 instruments, pas 1 100
    op.execute("ALTER TABLE instruments ADD COLUMN is_featured boolean NOT NULL DEFAULT false")
    op.execute("UPDATE instruments SET is_featured = true")
    op.execute(
        """
        CREATE TABLE index_lists (
            code         text PRIMARY KEY CHECK (code ~ '^[A-Z0-9]{2,12}$'),
            name         text NOT NULL,
            source_url   text NOT NULL,
            member_count integer NOT NULL CHECK (member_count > 0)
        )
        """
    )
    op.execute(
        """
        CREATE TABLE index_members (
            index_code text NOT NULL REFERENCES index_lists (code) ON DELETE CASCADE,
            symbol     text NOT NULL REFERENCES instruments (symbol) ON DELETE CASCADE,
            PRIMARY KEY (index_code, symbol)
        )
        """
    )
    op.execute("CREATE INDEX index_members_symbol_idx ON index_members (symbol)")

    _insert_markets(connection, calendars)
    for order, code in enumerate(MARKET_ORDER, start=1):
        connection.execute(
            sa.text("UPDATE markets SET display_order = :order WHERE code = :code"),
            {"order": order, "code": code},
        )
    _insert_instruments(connection, catalogue["instruments"])
    _complete_existing(connection, catalogue["updates"])
    _insert_memberships(
        connection,
        [
            {"code": item["code"], "name": item["name"], "url": item["url"], "count": item["count"]}
            for item in catalogue["lists"]
        ],
        [*catalogue["instruments"], *catalogue["updates"]],
    )
    for code, *_, reference in NEW_MARKETS:
        if reference:
            connection.execute(
                sa.text(
                    "UPDATE markets SET reference_symbol = :symbol WHERE code = :code "
                    "AND EXISTS (SELECT 1 FROM instruments WHERE symbol = :symbol)"
                ),
                {"symbol": reference, "code": code},
            )


def downgrade() -> None:
    catalogue = json.loads(CATALOGUE_FILE.read_text(encoding="utf-8"))
    new_symbols = [row["symbol"] for row in catalogue["instruments"]]
    connection = op.get_bind()
    op.execute("DROP TABLE index_members")
    op.execute("DROP TABLE index_lists")
    connection.execute(
        sa.text("UPDATE markets SET reference_symbol = NULL WHERE code = ANY(:codes)"),
        {"codes": [code for code, *_ in NEW_MARKETS]},
    )
    for table in (
        "candles",
        "simulation_parameters",
        "news_keywords",
        "commodity_factors",
        "company_fundamentals",
    ):
        # Nom de table constant de ce fichier
        statement = sa.text(f"DELETE FROM {table} WHERE symbol = ANY(:symbols)")  # noqa: S608
        connection.execute(statement, {"symbols": new_symbols})
    connection.execute(
        sa.text("DELETE FROM instruments WHERE symbol = ANY(:symbols)"), {"symbols": new_symbols}
    )
    connection.execute(
        sa.text("DELETE FROM markets WHERE code = ANY(:codes)"),
        {"codes": [code for code, *_ in NEW_MARKETS]},
    )
    # Les places d'origine se suivent de nouveau, dans le même ordre
    op.execute(
        """
        UPDATE markets SET display_order = ranked.position
        FROM (SELECT code, row_number() OVER (ORDER BY display_order) AS position FROM markets)
            AS ranked
        WHERE markets.code = ranked.code
        """
    )
    op.execute(
        "UPDATE instruments SET attributes = attributes - 'isin' - 'lei' - 'officialWebsite' "
        "- 'wikidataItem' - 'cik' - 'sectorSource'"
    )
    op.execute("ALTER TABLE instruments DROP COLUMN sector, DROP COLUMN is_featured")
