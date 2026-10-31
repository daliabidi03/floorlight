"""Recherche intelligente dans le catalogue (refonte visuelle 2, ADR-022 D5) : symbole, nom, ISIN
ou secteur ; sans accents ni casse ; tolérante aux fautes de frappe ; résultats classés.

Chaque mot saisi doit trouver l'instrument ; le score d'un instrument est celui de son mot le
moins bien trouvé. À score égal, l'ordre du catalogue décide.
"""

import re
import unicodedata
from collections.abc import Iterable
from dataclasses import dataclass
from enum import StrEnum

from app.domain.instrument import Instrument
from app.domain.sector_taxonomy import SECTOR_LABELS

# Une faute tolérée dans un mot de 4 lettres et plus, deux à partir de 8 : « nestel » trouve
# « Nestlé », « microsfot » trouve « Microsoft » ; un mot plus court doit être exact
TYPO_FREE_LENGTH = 4
TWO_TYPOS_LENGTH = 8
WORD = re.compile(r"[a-z0-9]+")


class MatchedField(StrEnum):
    SYMBOL = "SYMBOL"
    ISIN = "ISIN"
    NAME = "NAME"
    SECTOR = "SECTOR"


# Du plus sûr au moins sûr : un symbole exact passe avant un nom qui ressemble
EXACT_SYMBOL = 100
EXACT_ISIN = 95
SYMBOL_PREFIX = 80
NAME_WORD_PREFIX = 70
NAME_CONTAINS = 60
SECTOR_CONTAINS = 40
TYPO = 30
TYPO_PENALTY = 5


@dataclass(frozen=True, slots=True)
class SearchHit:
    instrument: Instrument
    score: int
    matched: MatchedField


def normalize(text: str) -> str:
    """Minuscules, sans accents ni ponctuation superflue : « Nestlé S.A. » → « nestle s a »."""
    decomposed = unicodedata.normalize("NFKD", text.casefold())
    without_accents = "".join(char for char in decomposed if not unicodedata.combining(char))
    return " ".join(WORD.findall(without_accents))


def search(instruments: Iterable[Instrument], query: str, limit: int) -> list[SearchHit]:
    """Les `limit` instruments qui répondent le mieux à `query` ; aucun pour une saisie vide."""
    tokens = normalize(query).split()
    if not tokens:
        return []
    hits: list[tuple[int, SearchHit]] = []
    for position, instrument in enumerate(instruments):
        hit = _hit(instrument, tokens)
        if hit is not None:
            hits.append((position, hit))
    hits.sort(key=lambda pair: (-pair[1].score, pair[0]))
    return [hit for _, hit in hits[:limit]]


def _hit(instrument: Instrument, tokens: list[str]) -> SearchHit | None:
    symbol = normalize(instrument.symbol).replace(" ", "")
    name = normalize(instrument.name)
    name_words = name.split()
    isin = normalize(str(instrument.attributes.get("isin", ""))).replace(" ", "")
    sector = "" if instrument.sector is None else normalize(SECTOR_LABELS[instrument.sector])
    scored = [_token_score(token, symbol, isin, name, name_words, sector) for token in tokens]
    if any(score is None for score in scored):
        return None
    worst = min((score for score in scored if score is not None), key=lambda pair: pair[0])
    return SearchHit(instrument, worst[0], worst[1])


def _token_score(
    token: str, symbol: str, isin: str, name: str, name_words: list[str], sector: str
) -> tuple[int, MatchedField] | None:
    if token == symbol:
        return EXACT_SYMBOL, MatchedField.SYMBOL
    if isin and token == isin:
        return EXACT_ISIN, MatchedField.ISIN
    if symbol.startswith(token):
        return SYMBOL_PREFIX, MatchedField.SYMBOL
    if any(word.startswith(token) for word in name_words):
        return NAME_WORD_PREFIX, MatchedField.NAME
    if token in name:
        return NAME_CONTAINS, MatchedField.NAME
    if sector and token in sector:
        return SECTOR_CONTAINS, MatchedField.SECTOR
    allowed = _allowed_typos(token)
    if allowed == 0:
        return None
    distances = [
        distance
        for word in (*name_words, symbol)
        if (distance := typo_distance(token, word, allowed)) is not None
    ]
    if not distances:
        return None
    return TYPO - TYPO_PENALTY * min(distances), MatchedField.NAME


def _allowed_typos(token: str) -> int:
    if len(token) < TYPO_FREE_LENGTH:
        return 0
    return 2 if len(token) >= TWO_TYPOS_LENGTH else 1


def typo_distance(token: str, word: str, limit: int) -> int | None:
    """Fautes de frappe entre un mot saisi et un mot du nom, ou son début (saisie en cours) :
    lettre en trop, en moins, remplacée, ou deux lettres voisines inversées (distance de
    Damerau-Levenshtein restreinte). Aucune au-delà de `limit`.

    La première lettre doit être juste, ou inversée avec la deuxième : c'est la faute la plus
    rare, et cette règle évite de comparer chaque mot du catalogue à chaque saisie.
    """
    if len(word) < len(token) - limit:
        return None
    if word[0] != token[0] and word[:2] != token[1::-1]:
        return None
    best = min(_restricted_distance(token, candidate) for candidate in {word, word[: len(token)]})
    return best if best <= limit else None


def _restricted_distance(left: str, right: str) -> int:
    rows = len(left) + 1
    columns = len(right) + 1
    table = [[0] * columns for _ in range(rows)]
    for row in range(rows):
        table[row][0] = row
    for column in range(columns):
        table[0][column] = column
    for row in range(1, rows):
        for column in range(1, columns):
            cost = 0 if left[row - 1] == right[column - 1] else 1
            table[row][column] = min(
                table[row - 1][column] + 1,
                table[row][column - 1] + 1,
                table[row - 1][column - 1] + cost,
            )
            if (
                row > 1
                and column > 1
                and left[row - 1] == right[column - 2]
                and left[row - 2] == right[column - 1]
            ):
                table[row][column] = min(table[row][column], table[row - 2][column - 2] + 1)
    return table[-1][-1]
