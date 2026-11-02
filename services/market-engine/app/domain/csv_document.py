"""Fichier CSV des exports de l'administration (refonte 2, ADR-022 D11), aux mêmes règles que
l'interface et que core-api : séparateur « ; » et marque BOM UTF-8 (ce qu'attend Excel en
français), fins de ligne CRLF. Une cellule qui commencerait une formule (=, +, -, @) est précédée
d'une apostrophe : un tableur l'affiche sans l'exécuter (CWE-1236). Un nombre négatif reste un
nombre.
"""

import re
from collections.abc import Sequence

MEDIA_TYPE = "text/csv; charset=utf-8"
_SEPARATOR = ";"
_LINE_END = "\r\n"
_BYTE_ORDER_MARK = "﻿"
_FORMULA_START = re.compile(r"^[=+\-@\t\r]")
_NUMBER = re.compile(r"^-?\d+([.,]\d+)?$")
_MUST_BE_QUOTED = re.compile(r"[\";\n\r]")


def escape_cell(cell: str | None) -> str:
    if cell is None:
        return ""
    safe = f"'{cell}" if _FORMULA_START.search(cell) and not _NUMBER.match(cell) else cell
    if _MUST_BE_QUOTED.search(safe):
        return '"' + safe.replace('"', '""') + '"'
    return safe


def csv_document(headers: Sequence[str], rows: Sequence[Sequence[str | None]]) -> str:
    lines = [_SEPARATOR.join(escape_cell(cell) for cell in line) for line in [headers, *rows]]
    return _BYTE_ORDER_MARK + _LINE_END.join(lines)
