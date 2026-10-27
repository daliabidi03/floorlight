"""Places de cotation et instruments des 4 classes d'actifs (TRD-01, OBJ-02, ADR-007 D1).

Révision : 0002
Précédente : 0001
Créée le : 2026-10-27

Prix de référence : derniers cours relevés le 27/10/2026 (Yahoo Finance, graphique journalier).
Ils servent seulement à démarrer la simulation quand aucun historique n'a été importé.
Les obligations sont des émissions types (pédagogiques) ; leur prix de référence est calculé à
partir des courbes des taux du 26/10/2026 (Trésor américain, BCE : courbe AAA de la zone euro).
"""

from collections.abc import Sequence
from datetime import date

import sqlalchemy as sa
from alembic import op

revision: str = "0002"
down_revision: str | None = "0001"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

WEEKDAYS = ("MON", "TUE", "WED", "THU", "FRI")
REFERENCE_DATE = date(2026, 10, 27)


def weekday_sessions(opens: str, closes: str, pre_open_minutes: int = 0) -> list[dict[str, object]]:
    """Une séance par jour ouvré, du lundi au vendredi."""
    return [
        {"opens": f"{day} {opens}", "closes": f"{day} {closes}", "preOpenMinutes": pre_open_minutes}
        for day in WEEKDAYS
    ]


# Séance de CME Globex : du dimanche 17:00 au vendredi 16:00 (heure de Chicago), avec une pause
# quotidienne de 16:00 à 17:00. La pré-ouverture du dimanche dure une heure.
CME_GLOBEX_SESSIONS = [
    {"opens": "SUN 17:00", "closes": "MON 16:00", "preOpenMinutes": 60},
    {"opens": "MON 17:00", "closes": "TUE 16:00", "preOpenMinutes": 0},
    {"opens": "TUE 17:00", "closes": "WED 16:00", "preOpenMinutes": 0},
    {"opens": "WED 17:00", "closes": "THU 16:00", "preOpenMinutes": 0},
    {"opens": "THU 17:00", "closes": "FRI 16:00", "preOpenMinutes": 0},
]

MARKETS = [
    (
        "NYSE",
        "New York Stock Exchange",
        "America/New_York",
        weekday_sessions("09:30", "16:00", 180),
    ),
    ("EURONEXT_PARIS", "Euronext Paris", "Europe/Paris", weekday_sessions("09:00", "17:30", 105)),
    ("CME_GLOBEX", "CME Globex (NYMEX, COMEX)", "America/Chicago", CME_GLOBEX_SESSIONS),
    (
        "FOREX",
        "Marché des changes (Forex, de gré à gré)",
        "America/New_York",
        [{"opens": "SUN 17:00", "closes": "FRI 17:00", "preOpenMinutes": 0}],
    ),
    (
        "BONDS_US",
        "Bons du Trésor américain (de gré à gré)",
        "America/New_York",
        weekday_sessions("08:00", "17:00"),
    ),
    (
        "BONDS_EUR",
        "Emprunts d'État de la zone euro (de gré à gré)",
        "Europe/Paris",
        weekday_sessions("08:00", "18:00"),
    ),
]

EQUITY_DESCRIPTION = "Action : une part du capital de l'entreprise, cotée en bourse."
BOND_DESCRIPTION = (
    "Obligation d'État : un prêt à l'État, qui verse un coupon fixe chaque année puis rembourse "
    "100 % du nominal à l'échéance. Émission type, choisie pour l'apprentissage."
)


def equity(
    symbol: str, name: str, market: str, currency: str, sector: str, price: str, history: str
) -> dict[str, object]:
    return {
        "symbol": symbol,
        "name": name,
        "asset_class": "EQUITY",
        "market_code": market,
        "currency": currency,
        "tick_size": "0.01",
        "lot_size": "1",
        "description": EQUITY_DESCRIPTION,
        "attributes": {"sector": sector},
        "history_symbol": history,
        "reference_price": price,
    }


def bond(
    symbol: str,
    name: str,
    market: str,
    currency: str,
    coupon_rate: str,
    maturity: str,
    coupon_frequency: int,
    issuer: str,
    credit_spread_bps: int,
    price: str,
) -> dict[str, object]:
    return {
        "symbol": symbol,
        "name": name,
        "asset_class": "BOND",
        "market_code": market,
        "currency": currency,
        "tick_size": "0.001",
        "lot_size": "1",
        "description": BOND_DESCRIPTION,
        "attributes": {
            "issuer": issuer,
            "couponRate": coupon_rate,
            "maturityDate": maturity,
            "couponFrequency": coupon_frequency,
            "faceValue": "100",
            "curveCurrency": currency,
            "creditSpreadBps": credit_spread_bps,
            "isRepresentativeIssue": True,
        },
        "history_symbol": None,
        "reference_price": price,
    }


def commodity(
    symbol: str, name: str, tick: str, unit: str, price: str, history: str, description: str
) -> dict[str, object]:
    return {
        "symbol": symbol,
        "name": name,
        "asset_class": "COMMODITY",
        "market_code": "CME_GLOBEX",
        "currency": "USD",
        "tick_size": tick,
        "lot_size": "1",
        "description": description,
        "attributes": {"unit": unit},
        "history_symbol": history,
        "reference_price": price,
    }


def currency_pair(
    base: str, quote: str, name: str, tick: str, price: str, history: str
) -> dict[str, object]:
    return {
        "symbol": f"{base}{quote}",
        "name": name,
        "asset_class": "FOREX",
        "market_code": "FOREX",
        "currency": quote,
        "tick_size": tick,
        "lot_size": "1",
        "description": (
            f"Paire de devises : prix d'1 {base} exprimé en {quote}. "
            "Monter signifie que la première devise s'apprécie."
        ),
        "attributes": {"baseCurrency": base, "quoteCurrency": quote},
        "history_symbol": history,
        "reference_price": price,
    }


INSTRUMENTS = [
    equity("KO", "Coca-Cola", "NYSE", "USD", "Consommation de base", "91.18", "KO"),
    equity("JPM", "JPMorgan Chase", "NYSE", "USD", "Banque", "335.79", "JPM"),
    equity("IBM", "IBM", "NYSE", "USD", "Technologies de l'information", "250.25", "IBM"),
    equity("TTE", "TotalEnergies", "EURONEXT_PARIS", "EUR", "Énergie", "83.00", "TTE.PA"),
    equity("SAN", "Sanofi", "EURONEXT_PARIS", "EUR", "Santé", "75.15", "SAN.PA"),
    equity("AIR", "Airbus", "EURONEXT_PARIS", "EUR", "Aéronautique et défense", "192.74", "AIR.PA"),
    bond(
        "UST-2028",
        "Trésor US 3,75 % 2028",
        "BONDS_US",
        "USD",
        "0.0375",
        "2028-10-31",
        2,
        "Trésor des États-Unis",
        0,
        "97.976",
    ),
    bond(
        "UST-2035",
        "Trésor US 4,25 % 2035",
        "BONDS_US",
        "USD",
        "0.0425",
        "2035-11-15",
        2,
        "Trésor des États-Unis",
        0,
        "94.437",
    ),
    bond(
        "UST-2055",
        "Trésor US 4,75 % 2055",
        "BONDS_US",
        "USD",
        "0.0475",
        "2055-08-15",
        2,
        "Trésor des États-Unis",
        0,
        "91.506",
    ),
    bond(
        "OAT-2036",
        "OAT France 3,00 % 2036",
        "BONDS_EUR",
        "EUR",
        "0.030",
        "2036-05-25",
        1,
        "Agence France Trésor",
        75,
        "90.865",
    ),
    bond(
        "BUND-2035",
        "Bund Allemagne 2,60 % 2035",
        "BONDS_EUR",
        "EUR",
        "0.026",
        "2035-08-15",
        1,
        "Finanzagentur (Allemagne)",
        0,
        "94.246",
    ),
    commodity(
        "CL",
        "Pétrole brut WTI",
        "0.01",
        "baril",
        "100.15",
        "CL=F",
        "Pétrole brut américain (West Texas Intermediate), contrat à terme en dollars par baril.",
    ),
    commodity(
        "NG",
        "Gaz naturel (Henry Hub)",
        "0.001",
        "MMBtu",
        "3.063",
        "NG=F",
        "Gaz naturel américain, contrat à terme en dollars par million de BTU.",
    ),
    commodity(
        "GC",
        "Or",
        "0.1",
        "once troy",
        "4074.4",
        "GC=F",
        "Or, contrat à terme en dollars par once troy (31,1 g) : valeur refuge.",
    ),
    commodity(
        "SI",
        "Argent",
        "0.005",
        "once troy",
        "54.505",
        "SI=F",
        "Argent métal, contrat à terme en dollars par once troy : précieux et industriel.",
    ),
    commodity(
        "HG",
        "Cuivre",
        "0.0005",
        "livre",
        "6.661",
        "HG=F",
        "Cuivre, contrat à terme en dollars par livre (454 g) : baromètre de l'industrie.",
    ),
    currency_pair("EUR", "USD", "Euro / Dollar américain", "0.00001", "1.11300", "EURUSD=X"),
    currency_pair(
        "GBP", "USD", "Livre sterling / Dollar américain", "0.00001", "1.33060", "GBPUSD=X"
    ),
    currency_pair("USD", "JPY", "Dollar américain / Yen japonais", "0.001", "157.888", "JPY=X"),
    currency_pair("USD", "CHF", "Dollar américain / Franc suisse", "0.00001", "0.82800", "CHF=X"),
    currency_pair("EUR", "GBP", "Euro / Livre sterling", "0.00001", "0.83580", "EURGBP=X"),
]


def upgrade() -> None:
    op.execute(
        """
        CREATE TABLE markets (
            code          text PRIMARY KEY CHECK (code ~ '^[A-Z][A-Z_]{1,29}$'),
            name          text NOT NULL,
            timezone      text NOT NULL,
            schedule      jsonb NOT NULL,
            display_order integer NOT NULL
        )
        """
    )
    op.execute(
        """
        CREATE TABLE instruments (
            symbol                text PRIMARY KEY CHECK (symbol ~ '^[A-Z0-9][A-Z0-9-]{0,19}$'),
            name                  text NOT NULL,
            asset_class           text NOT NULL
                CHECK (asset_class IN ('EQUITY', 'BOND', 'COMMODITY', 'FOREX')),
            market_code           text NOT NULL REFERENCES markets (code),
            currency              text NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
            tick_size             numeric(20, 10) NOT NULL CHECK (tick_size > 0),
            lot_size              numeric(20, 4) NOT NULL CHECK (lot_size > 0),
            description           text NOT NULL,
            attributes            jsonb NOT NULL DEFAULT '{}'::jsonb,
            history_symbol        text,
            reference_price       numeric(24, 10) NOT NULL CHECK (reference_price > 0),
            reference_price_as_of date NOT NULL,
            display_order         integer NOT NULL,
            is_active             boolean NOT NULL DEFAULT true,
            updated_at            timestamptz NOT NULL DEFAULT now()
        )
        """
    )
    op.execute(
        "CREATE INDEX instruments_asset_class_idx ON instruments (asset_class, display_order)"
    )

    markets = sa.table(
        "markets",
        sa.column("code"),
        sa.column("name"),
        sa.column("timezone"),
        sa.column("schedule", sa.dialects.postgresql.JSONB),
        sa.column("display_order"),
    )
    op.bulk_insert(
        markets,
        [
            {
                "code": code,
                "name": name,
                "timezone": timezone,
                "schedule": {"windows": windows},
                "display_order": order,
            }
            for order, (code, name, timezone, windows) in enumerate(MARKETS, start=1)
        ],
    )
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
        sa.column("attributes", sa.dialects.postgresql.JSONB),
        sa.column("history_symbol"),
        sa.column("reference_price", sa.Numeric),
        sa.column("reference_price_as_of", sa.Date),
        sa.column("display_order"),
    )
    op.bulk_insert(
        instruments,
        [
            {**row, "reference_price_as_of": REFERENCE_DATE, "display_order": order}
            for order, row in enumerate(INSTRUMENTS, start=1)
        ],
    )
    op.execute("COMMENT ON TABLE instruments IS 'Catalogue des instruments (ADR-007 D1)'")


def downgrade() -> None:
    op.execute("DROP TABLE instruments")
    op.execute("DROP TABLE markets")
