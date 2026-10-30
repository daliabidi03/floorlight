"""Lecture des tableaux de Wikipédia (wikitexte) : lignes, cellules, liens et modèles.

Les listes des indices (constituants, secteurs, symboles) sont des tableaux de wikitexte. Une
cellule peut contenir des liens `[[Titre|texte]]`, des modèles `{{Nom|argument}}` et des renvois
`<ref>…</ref>` : un `|` n'y sépare pas des cellules. Le découpage suit donc les crochets et les
accolades ouverts.
"""

import re
from dataclasses import dataclass

REFERENCE = re.compile(r"<ref[^>/]*/>|<ref[^>]*>.*?</ref>", re.DOTALL)
HTML_TAG = re.compile(r"<[^>]+>")
COMMENT = re.compile(r"<!--.*?-->", re.DOTALL)
TABLE = re.compile(r"\{\|.*?\n\|\}", re.DOTALL)
LINK = re.compile(r"\[\[([^\]|]+)(?:\|([^\]]*))?\]\]")
EXTERNAL_LINK = re.compile(r"\[https?://\S+\s+([^\]]*)\]")
TEMPLATE = re.compile(r"\{\{[^{}]*\}\}")
EMPHASIS = re.compile(r"'{2,}")
SPACES = re.compile(r"\s+")


@dataclass(frozen=True, slots=True)
class Template:
    """Un modèle `{{Nom|arg1|arg2|clé=valeur}}` : son nom et ses arguments positionnels."""

    name: str
    arguments: tuple[str, ...]


def tables(wikitext: str) -> list[str]:
    """Les tableaux de la page, dans l'ordre (sans les commentaires HTML)."""
    return TABLE.findall(COMMENT.sub("", wikitext))


def table_with(wikitext: str, marker: str) -> str:
    """Le premier tableau qui contient `marker` (ex. `id="constituents"`, un en-tête)."""
    for table in tables(wikitext):
        if marker in table:
            return table
    raise ValueError(f"Aucun tableau ne contient « {marker} ».")


def split_outside_brackets(text: str, separator: str) -> list[str]:
    """Découpe `text` sur `separator`, sauf à l'intérieur de [[…]] et de {{…}}."""
    parts: list[str] = []
    depth = 0
    start = 0
    index = 0
    while index < len(text):
        pair = text[index : index + 2]
        if pair in ("[[", "{{"):
            depth += 1
            index += 2
            continue
        if pair in ("]]", "}}") and depth > 0:
            depth -= 1
            index += 2
            continue
        if depth == 0 and text.startswith(separator, index):
            parts.append(text[start:index])
            index += len(separator)
            start = index
            continue
        index += 1
    parts.append(text[start:])
    return parts


def _cell_content(raw: str) -> str:
    """Contenu d'une cellule, sans ses attributs (`style="…" | contenu`)."""
    pieces = split_outside_brackets(raw, "|")
    if len(pieces) > 1 and "=" in pieces[0] and "[[" not in pieces[0] and "{{" not in pieces[0]:
        return "|".join(pieces[1:]).strip()
    return raw.strip()


def rows(table: str) -> list[list[str]]:
    """Lignes de données d'un tableau (les en-têtes `!` exclus), chacune en cellules brutes.

    Une cellule peut être sur la même ligne que les autres (`| a || b`) ou sur sa propre ligne
    (`| a` ou `|| a`) ; une ligne qui ne commence ni par `|` ni par `!` prolonge la cellule.
    """
    body_lines = table.split("\n")[1:]
    result: list[list[str]] = []
    cells: list[str] = []
    is_header = False

    def close_row() -> None:
        if cells and not is_header:
            result.append([_cell_content(cell) for cell in cells])

    for line in body_lines:
        if line.startswith("|}"):
            break
        if line.startswith("|-"):
            close_row()
            cells = []
            is_header = False
            continue
        if line.startswith("|+"):
            continue
        if line.startswith("!"):
            is_header = True
            cells.extend(split_outside_brackets(line[1:], "!!"))
            continue
        if line.startswith("|"):
            # « || cellule » en début de ligne (liste du S&P 500) équivaut à « | cellule »
            content = line[2:] if line.startswith("||") else line[1:]
            cells.extend(split_outside_brackets(content, "||"))
            continue
        if cells:
            cells[-1] = f"{cells[-1]}\n{line}"
    close_row()
    return result


def templates(cell: str) -> list[Template]:
    """Les modèles d'une cellule, du plus intérieur au plus extérieur."""
    found: list[Template] = []
    text = cell
    while True:
        match = TEMPLATE.search(text)
        if match is None:
            return found
        parts = [part.strip() for part in match.group(0)[2:-2].split("|")]
        name, *arguments = parts
        found.append(Template(name, tuple(arg for arg in arguments if "=" not in arg)))
        text = text[: match.start()] + text[match.end() :]


def first_link(cell: str) -> tuple[str, str] | None:
    """Le premier lien interne : (titre de l'article, texte affiché)."""
    match = LINK.search(REFERENCE.sub("", cell))
    if match is None:
        return None
    title = match.group(1).strip()
    shown = (match.group(2) or title).strip()
    return title, shown


def plain_text(cell: str) -> str:
    """Texte lisible d'une cellule : liens réduits à leur texte, sans renvois, modèles ni HTML."""
    text = REFERENCE.sub("", COMMENT.sub("", cell))
    previous = None
    while previous != text:
        previous = text
        text = TEMPLATE.sub("", text)
    text = LINK.sub(lambda match: match.group(2) or match.group(1), text)
    text = EXTERNAL_LINK.sub(lambda match: match.group(1), text)
    text = HTML_TAG.sub(" ", EMPHASIS.sub("", text))
    return SPACES.sub(" ", text).strip()
