"""Places du monde, lot 9 (EXT-24, ADR-043 D6) : une bourse de valeurs par pays qui n'en avait pas.

Révision : 0049
Précédente : 0048
Créée le : 2026-11-08

Relit `alembic/data/places_du_monde.json`, reconstruit par
`data/seeds/places/construire_places.py` (164 places). Une base créée après ce lot les a déjà par
0046 ; une base plus ancienne reçoit ici les 49 places nouvelles. Aucune n'a d'horaires connus ni
d'indice importé (ADR-043 D2, D3).
"""

import json
from collections.abc import Sequence
from pathlib import Path

import sqlalchemy as sa
from alembic import op

revision: str = "0049"
down_revision: str | None = "0048"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

PLACES_FILE = Path(__file__).parents[1] / "data" / "places_du_monde.json"
NEW_PLACES = (
    "XALS",
    "XARM",
    "XSSE",
    "XBAB",
    "XBUL",
    "XBOL",
    "XBAA",
    "BCSE",
    "XDSX",
    "XBNV",
    "XBVC",
    "XBVR",
    "XALG",
    "XQUI",
    "XSPS",
    "XGSE",
    "XCIE",
    "GSXL",
    "XGTG",
    "XBCV",
    "XIQS",
    "XTEH",
    "XKSE",
    "XCSX",
    "XECS",
    "XCAY",
    "XLAO",
    "XBEY",
    "XLSM",
    "XMOL",
    "XMNX",
    "XMAE",
    "XULA",
    "MALX",
    "XMSW",
    "XMAN",
    "XVPA",
    "XBSE",
    "XKHA",
    "XSVA",
    "XDSE",
    "XSWA",
    "XTRN",
    "PFTS",
    "XMNT",
    "XSTE",
    "SVXI",
    "BVCA",
    "MIHI",
)


def upgrade() -> None:
    document = json.loads(PLACES_FILE.read_text(encoding="utf-8"))
    connection = op.get_bind()
    last_order = connection.execute(
        sa.text("SELECT coalesce(max(display_order), 0) FROM place_registry")
    ).scalar_one()
    new_places = [place for place in document["places"] if place["mic"] in NEW_PLACES]
    for offset, place in enumerate(new_places, start=1):
        index = place["index"] or {}
        connection.execute(
            sa.text(
                """
                INSERT INTO place_registry (mic, name, iso_name, country_code, city, timezone,
                    website, is_wfe_member, market_code, index_name, index_symbol, display_order,
                    built_at)
                VALUES (:mic, :name, :iso_name, :country, :city, :timezone, :website, :is_wfe,
                    NULL, :index_name, :index_symbol, :order, :built_at)
                ON CONFLICT (mic) DO NOTHING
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
                "index_name": index.get("name"),
                "index_symbol": index.get("symbol"),
                "order": last_order + offset,
                "built_at": document["builtAt"],
            },
        )


def downgrade() -> None:
    op.get_bind().execute(
        sa.text("DELETE FROM place_registry WHERE mic = ANY(:mics)"), {"mics": list(NEW_PLACES)}
    )
