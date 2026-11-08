"""Toutes les places du monde (EXT-24, EXT-25, ADR-043).

Révision : 0046
Précédente : 0045
Créée le : 2026-11-07

Relit `alembic/data/places_du_monde.json`, construit à partir de la liste ISO 10383, de la page des
membres de la World Federation of Exchanges et d'`exchange_calendars` (`data/seeds/places/`). Une
place dont les horaires sont connus devient une place de cotation à part entière ; son indice
principal entre au catalogue quand Yahoo Finance le cote. Aucune ligne n'est écrite à la main.
"""

import json
from collections.abc import Sequence
from pathlib import Path
from typing import Any

import sqlalchemy as sa
from alembic import op

revision: str = "0046"
down_revision: str | None = "0045"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

PLACES_FILE = Path(__file__).parents[1] / "data" / "places_du_monde.json"
LOCATION_DIGITS = 4
INDEX_TICK = "0.01"
# Les paramètres de départ d'un indice (instrument_definition.INDEX_START), volatilité mesurée
INDEX_MODEL = "MERTON"
INDEX_PARAMETERS = {
    "drift": 0.06,
    "jumpIntensity": 0.3,
    "jumpMean": -0.05,
    "jumpVolatility": 0.05,
    "averageDailyVolume": 0,
}
SOURCES = (
    {
        "code": "ISO_MIC_LIST",
        "name": "ISO 10383, codes MIC des places de marché",
        "url": "https://www.iso20022.org/market-identifier-codes",
        "licence": "Liste publique de l'autorité d'enregistrement ISO 10383",
        "provides": "Le code MIC, le nom, le pays, la ville et le site de chaque place",
        "cadence": "Mensuelle ; relevée à chaque construction du registre",
        "is_official": True,
    },
    {
        "code": "WFE_MEMBERS",
        "name": "World Federation of Exchanges, liste des membres",
        "url": "https://www.world-exchanges.org/membership-events",
        "licence": "Page publique ; seuls les noms des membres sont repris",
        "provides": "Les bourses membres de la fédération mondiale",
        "cadence": "Relevée à chaque construction du registre",
        "is_official": True,
    },
    {
        "code": "EXCHANGE_CALENDARS",
        "name": "exchange_calendars, calendriers des places",
        "url": "https://github.com/gerrymanoim/exchange_calendars",
        "licence": "Apache-2.0",
        "provides": "Les horaires de séance, les jours fermés et les séances écourtées",
        "cadence": "Relevée à chaque construction du registre",
        "is_official": False,
    },
)


def _market_of(place: dict[str, Any]) -> str | None:
    if place["marketCode"] is not None:
        return str(place["marketCode"])
    return str(place["mic"]) if place["schedule"] is not None else None


def _insert_markets(connection: sa.Connection, places: list[dict[str, Any]]) -> None:
    last_order = connection.execute(sa.text("SELECT max(display_order) FROM markets")).scalar_one()
    new_places = [place for place in places if place["schedule"] is not None]
    for offset, place in enumerate(new_places, start=1):
        schedule = dict(place["schedule"])
        timezone = schedule.pop("timezone")
        has_location = place["latitude"] is not None
        connection.execute(
            sa.text(
                """
                INSERT INTO markets (code, name, timezone, schedule, display_order, city,
                    latitude, longitude)
                VALUES (:code, :name, :timezone, CAST(:schedule AS jsonb), :display_order, :city,
                    :latitude, :longitude)
                """
            ),
            {
                "code": place["mic"],
                "name": place["name"],
                "timezone": timezone,
                "schedule": json.dumps(schedule, ensure_ascii=False),
                "display_order": last_order + offset,
                "city": place["city"] if has_location else None,
                "latitude": round(place["latitude"], LOCATION_DIGITS) if has_location else None,
                "longitude": round(place["longitude"], LOCATION_DIGITS) if has_location else None,
            },
        )


def _insert_indices(connection: sa.Connection, places: list[dict[str, Any]]) -> None:
    last_order = connection.execute(
        sa.text("SELECT max(display_order) FROM instruments")
    ).scalar_one()
    imported = [
        place
        for place in places
        if place["index"] is not None and place["index"]["status"] == "IMPORTED"
    ]
    for offset, place in enumerate(imported, start=1):
        index = place["index"]
        connection.execute(
            sa.text(
                """
                INSERT INTO instruments (symbol, name, asset_class, market_code, currency,
                    tick_size, lot_size, description, attributes, history_symbol, reference_price,
                    reference_price_as_of, reference_price_source, provider_price_scale,
                    quote_provider, display_order)
                VALUES (:symbol, :name, 'INDEX', :market, :currency, :tick, 1, :description,
                    CAST(:attributes AS jsonb), :history, :price, :as_of, :source, 1,
                    'YAHOO_FINANCE', :display_order)
                """
            ),
            {
                "symbol": index["symbol"],
                "name": index["name"],
                "market": _market_of(place),
                "currency": index["currency"],
                "tick": INDEX_TICK,
                "description": f"Indice principal de {place['name']}.",
                # La fiche cite le site officiel de la place, d'après la liste ISO 10383 (ADM-02)
                "attributes": json.dumps(
                    {"placeName": place["name"], "placeWebsite": place["website"]},
                    ensure_ascii=False,
                ),
                "history": index["historySymbol"],
                "price": index["price"],
                "as_of": index["asOf"],
                "source": f"Yahoo Finance, dernier cours du {index['asOf']}",
                "display_order": last_order + offset,
            },
        )
        parameters = json.dumps({**INDEX_PARAMETERS, "volatility": index["volatility"]})
        connection.execute(
            sa.text(
                """
                INSERT INTO simulation_parameters (symbol, model, parameters, default_parameters)
                VALUES (:symbol, :model, CAST(:parameters AS jsonb), CAST(:parameters AS jsonb))
                """
            ),
            {"symbol": index["symbol"], "model": INDEX_MODEL, "parameters": parameters},
        )
        if place["marketCode"] is None:
            connection.execute(
                sa.text("UPDATE markets SET reference_symbol = :symbol WHERE code = :code"),
                {"symbol": index["symbol"], "code": place["mic"]},
            )


def _insert_registry(
    connection: sa.Connection, places: list[dict[str, Any]], built_at: str
) -> None:
    for order, place in enumerate(places, start=1):
        index = place["index"] or {}
        connection.execute(
            sa.text(
                """
                INSERT INTO place_registry (mic, name, iso_name, country_code, city, timezone,
                    website, is_wfe_member, market_code, index_name, index_symbol, display_order,
                    built_at)
                VALUES (:mic, :name, :iso_name, :country, :city, :timezone, :website, :is_wfe,
                    :market, :index_name, :index_symbol, :order, :built_at)
                """
            ),
            {
                "mic": place["mic"],
                "name": place["name"],
                "iso_name": place["isoName"],
                "country": place["countryCode"],
                "city": place["city"],
                "timezone": place["timezone"],
                "website": place["website"],
                "is_wfe": place["isWfeMember"],
                "market": _market_of(place),
                "index_name": index.get("name"),
                "index_symbol": index.get("symbol"),
                "order": order,
                "built_at": built_at,
            },
        )


def upgrade() -> None:
    document = json.loads(PLACES_FILE.read_text(encoding="utf-8"))
    places = document["places"]
    connection = op.get_bind()
    op.execute(
        """
        CREATE TABLE place_registry (
            mic           text PRIMARY KEY CHECK (mic ~ '^[A-Z0-9]{4}$'),
            name          text NOT NULL,
            iso_name      text NOT NULL,
            country_code  text NOT NULL CHECK (country_code ~ '^[A-Z]{2}$'),
            city          text NOT NULL,
            timezone      text NOT NULL,
            website       text,
            is_wfe_member boolean NOT NULL,
            market_code   text REFERENCES markets (code),
            index_name    text,
            index_symbol  text,
            display_order integer NOT NULL,
            built_at      date NOT NULL
        )
        """
    )
    _insert_markets(connection, places)
    _insert_indices(connection, places)
    _insert_registry(connection, places, document["builtAt"])
    for source in SOURCES:
        connection.execute(
            sa.text(
                """
                INSERT INTO data_sources (code, name, kind, url, licence, retrieved_at, provides,
                    cadence, is_official)
                VALUES (:code, :name, 'DATASET', :url, :licence, :retrieved_at, :provides,
                    :cadence, :is_official)
                """
            ),
            {**source, "retrieved_at": document["builtAt"]},
        )


def downgrade() -> None:
    document = json.loads(PLACES_FILE.read_text(encoding="utf-8"))
    places = document["places"]
    connection = op.get_bind()
    symbols = [
        place["index"]["symbol"]
        for place in places
        if place["index"] is not None and place["index"]["status"] == "IMPORTED"
    ]
    markets = [place["mic"] for place in places if place["schedule"] is not None]
    op.execute("DROP TABLE place_registry")
    connection.execute(
        sa.text("DELETE FROM data_sources WHERE code = ANY(:codes)"),
        {"codes": [source["code"] for source in SOURCES]},
    )
    connection.execute(
        sa.text("UPDATE markets SET reference_symbol = NULL WHERE code = ANY(:codes)"),
        {"codes": markets},
    )
    for table in ("candles", "simulation_parameters", "history_ranges"):
        # Nom de table constant de ce fichier
        statement = sa.text(f"DELETE FROM {table} WHERE symbol = ANY(:symbols)")  # noqa: S608
        connection.execute(statement, {"symbols": symbols})
    connection.execute(
        sa.text("DELETE FROM instruments WHERE symbol = ANY(:symbols)"), {"symbols": symbols}
    )
    connection.execute(sa.text("DELETE FROM markets WHERE code = ANY(:codes)"), {"codes": markets})
