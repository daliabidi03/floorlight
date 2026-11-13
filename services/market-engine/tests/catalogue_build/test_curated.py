"""Noms des obligations représentatives du catalogue (EXT-90, correction du 12/11/2026)."""

import json
import re
from pathlib import Path

from app.services.catalogue_build.curated import coupon_text

CATALOGUE_FILE = Path(__file__).parents[2] / "alembic" / "data" / "catalogue_elargi.json"


def test_le_coupon_s_ecrit_sans_zero_ni_virgule_inutiles() -> None:
    assert coupon_text("4.250") == "4,25"
    assert coupon_text("2.4") == "2,4"
    # Un coupon entier : « 3 % », jamais « 3, % »
    assert coupon_text("3.00") == "3"
    assert coupon_text("8") == "8"


def test_aucun_nom_du_catalogue_ne_garde_une_virgule_avant_le_pourcentage() -> None:
    catalogue = json.loads(CATALOGUE_FILE.read_text(encoding="utf-8"))
    names = [
        instrument["name"]
        for instrument in catalogue["instruments"]
        if re.search(r",\s*%", instrument["name"]) is not None
    ]
    assert names == []
