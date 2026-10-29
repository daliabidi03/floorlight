"""Carte des places de cotation : ville, coordonnées et instrument repère (EXT-11).

Révision : 0018
Précédente : 0017
Créée le : 2026-10-29

« La planète des marchés » (feuille de route vers la Phase 5, étape 2) place chaque place de
cotation sur une carte du monde et donne la variation du jour de son instrument repère.

- `city`, `latitude`, `longitude` : la ville de la place, coordonnées de la couche « Populated
  Places » 1:10m de Natural Earth v5.1.2 (domaine public), relevées le 29/10/2026. Les marchés de
  gré à gré (Forex, emprunts d'État américains et de la zone euro) n'ont pas de lieu unique : sans
  coordonnées, ils sont montés à part, sous la carte.
- `reference_symbol` : l'indice de la place s'il est au catalogue, sinon son principal instrument ;
  sa variation du jour représente la place.
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0018"
down_revision: str | None = "0017"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

NATURAL_EARTH = (
    "NATURAL_EARTH",
    "Natural Earth, Populated Places 1:10m v5.1.2 (coordonnées des villes des places)",
    "DATASET",
    "https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-populated-places/",
    "Domaine public (« Natural Earth is in the public domain »)",
)

# (place, ville, latitude, longitude, instrument repère)
PLACES = [
    ("NYSE", "New York", "40.7519", "-73.9820", "SPX"),
    ("NASDAQ", "New York", "40.7519", "-73.9820", "AAPL"),
    ("EURONEXT_PARIS", "Paris", "48.8686", "2.3314", "MC"),
    ("EURONEXT_AMSTERDAM", "Amsterdam", "52.3519", "4.9147", "ASML"),
    ("XETRA", "Francfort", "50.1000", "8.6750", "SX5E"),
    ("SIX", "Zurich", "47.3819", "8.5481", "NESN"),
    ("TSE", "Tokyo", "35.6870", "139.7495", "7203"),
    ("HKEX", "Hong Kong", "22.3069", "114.1831", "0700"),
    ("TWSE", "Taipei", "25.0358", "121.5683", "2330"),
    ("KRX", "Séoul", "37.5683", "126.9978", "005930"),
    ("NSE", "Bombay", "19.0189", "72.8550", "RELIANCE"),
    ("SAO_PAULO", "São Paulo", "-23.5567", "-46.6270", "PETR4"),
    ("BVMT", "Tunis", "36.8028", "10.1797", "TUNINDEX"),
    ("CME_GLOBEX", "Chicago", "41.8319", "-87.7520", "CL"),
    ("CBOT_GRAINS", "Chicago", "41.8319", "-87.7520", "ZW"),
    ("ICE_US_COFFEE", "New York", "40.7519", "-73.9820", "KC"),
    ("ICE_US_SUGAR", "New York", "40.7519", "-73.9820", "SB"),
    ("BONDS_TND", "Tunis", "36.8028", "10.1797", "TN-2033"),
]

# Marchés de gré à gré, sans lieu unique : seulement leur instrument repère
OVER_THE_COUNTER = [
    ("FOREX", "EURUSD"),
    ("BONDS_US", "UST-2035"),
    ("BONDS_EUR", "BUND-2035"),
]


def upgrade() -> None:
    op.execute(
        """
        ALTER TABLE markets
            ADD COLUMN city             text,
            ADD COLUMN latitude         numeric(7, 4) CHECK (latitude BETWEEN -90 AND 90),
            ADD COLUMN longitude        numeric(8, 4) CHECK (longitude BETWEEN -180 AND 180),
            ADD COLUMN reference_symbol text REFERENCES instruments (symbol),
            ADD CONSTRAINT markets_location_complete
                CHECK ((city IS NULL) = (latitude IS NULL)
                    AND (latitude IS NULL) = (longitude IS NULL))
        """
    )
    bind = op.get_bind()
    bind.exec_driver_sql(
        "INSERT INTO data_sources (code, name, kind, url, licence) VALUES (%s, %s, %s, %s, %s)",
        NATURAL_EARTH,
    )
    for code, city, latitude, longitude, symbol in PLACES:
        bind.exec_driver_sql(
            "UPDATE markets SET city = %s, latitude = %s, longitude = %s, reference_symbol = %s"
            " WHERE code = %s",
            (city, latitude, longitude, symbol, code),
        )
    for code, symbol in OVER_THE_COUNTER:
        bind.exec_driver_sql(
            "UPDATE markets SET reference_symbol = %s WHERE code = %s", (symbol, code)
        )


def downgrade() -> None:
    op.execute(
        """
        ALTER TABLE markets
            DROP CONSTRAINT markets_location_complete,
            DROP COLUMN reference_symbol,
            DROP COLUMN longitude,
            DROP COLUMN latitude,
            DROP COLUMN city
        """
    )
    op.execute("DELETE FROM data_sources WHERE code = 'NATURAL_EARTH'")
