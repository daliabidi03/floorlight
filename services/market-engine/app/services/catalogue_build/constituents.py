"""Constituants des indices, lus dans les listes de Wikipédia (étape D, ADR-016 D1).

Une fonction par liste : chaque liste a ses colonnes et sa façon d'écrire le symbole (modèle
`{{NyseSymbol|MMM}}`, suffixe Yahoo `ADS.DE`, code de Hong Kong `{{SEHK|5}}`…). Toutes rendent
la même structure, `Constituent`. Aucune entrée-sortie : le wikitexte est donné.
"""

import re
from dataclasses import dataclass

from app.domain.sector_taxonomy import (
    Sector,
    SectorScheme,
    company_sector,
    sector_of,
)
from app.services.catalogue_build.wikitext import (
    first_link,
    plain_text,
    rows,
    table_with,
    templates,
)

# Place de cotation d'après le suffixe du symbole chez Yahoo Finance
MARKET_OF_SUFFIX = {
    "PA": "EURONEXT_PARIS",
    "AS": "EURONEXT_AMSTERDAM",
    "BR": "EURONEXT_BRUSSELS",
    "DE": "XETRA",
    "MI": "BORSA_ITALIANA",
    "MC": "BME",
    "HE": "NASDAQ_HELSINKI",
    "L": "LSE",
    "SW": "SIX",
    "T": "TSE",
    "HK": "HKEX",
    "NS": "NSE",
    "TW": "TWSE",
    "KS": "KRX",
    "SA": "SAO_PAULO",
}
US_MARKET_OF_TEMPLATE = {"NyseSymbol": "NYSE", "NasdaqSymbol": "NASDAQ", "BZX link": "CBOE_BZX"}
NOT_A_SYMBOL = re.compile(r"[^A-Z0-9-]")
HONG_KONG_CODE_WIDTH = 4
TOPIX_LINE = re.compile(r"^\*\s*(\d{4})\s*\[\[([^\]|]+)(?:\|([^\]]*))?\]\]", re.MULTILINE)


@dataclass(frozen=True, slots=True)
class Constituent:
    """Une société d'une liste de constituants, telle que la source la décrit."""

    index_code: str
    name: str
    wiki_title: str | None
    wiki_language: str
    local_ticker: str
    yahoo_symbol: str | None
    market_code: str
    sector: Sector
    sector_source: str
    cik: str | None = None
    isin: str | None = None


class ConstituentListError(ValueError):
    """Une ligne de la liste ne se lit pas comme prévu (colonne absente, symbole inconnu)."""


def floorlight_ticker(local_ticker: str) -> str:
    """Symbole du catalogue (`[A-Z0-9-]`) : « BRK.B » → « BRK-B », « M&M » → « M-M »."""
    # « BA. » (BAE Systems à Londres) : le point final ne fait pas partie du symbole
    return NOT_A_SYMBOL.sub("-", local_ticker.strip().rstrip(".").upper())


def _name_and_title(cell: str) -> tuple[str, str | None]:
    link = first_link(cell)
    if link is None:
        return plain_text(cell), None
    title, shown = link
    return shown, title


def _yahoo_market(yahoo_symbol: str) -> str:
    _, _, suffix = yahoo_symbol.rpartition(".")
    market = MARKET_OF_SUFFIX.get(suffix)
    if market is None:
        raise ConstituentListError(f"Place inconnue pour le symbole Yahoo « {yahoo_symbol} ».")
    return market


def _isin(cell: str) -> str | None:
    for template in templates(cell):
        for argument in template.arguments:
            if re.fullmatch(r"[A-Z]{2}[A-Z0-9]{9}\d", argument):
                return argument
    return None


def sp500(wikitext: str) -> list[Constituent]:
    """S&P 500 : symbole, société, secteur GICS, sous-secteur, siège, date d'entrée, CIK."""
    result = []
    for row in rows(table_with(wikitext, 'id="constituents"')):
        symbol_templates = templates(row[0])
        if not symbol_templates or symbol_templates[0].name not in US_MARKET_OF_TEMPLATE:
            raise ConstituentListError(f"Symbole illisible : {row[0]}")
        template = symbol_templates[0]
        ticker = template.arguments[0]
        name, title = _name_and_title(row[1])
        sector_label = plain_text(row[2])
        result.append(
            Constituent(
                index_code="SPX",
                name=name,
                wiki_title=title,
                wiki_language="en",
                local_ticker=ticker,
                yahoo_symbol=ticker.replace(".", "-"),
                market_code=US_MARKET_OF_TEMPLATE[template.name],
                sector=sector_of(SectorScheme.GICS, sector_label),
                sector_source=f"GICS : {sector_label}",
                cik=plain_text(row[6]).zfill(10),
            )
        )
    return result


def euro_stoxx_50(wikitext: str) -> list[Constituent]:
    """Euro Stoxx 50 : symbole Yahoo, place principale, société, …, secteur GICS."""
    result = []
    for row in rows(table_with(wikitext, 'id="constituents"')):
        yahoo_symbol = plain_text(row[0])
        name, title = _name_and_title(row[2])
        sector_label = plain_text(row[5])
        result.append(
            Constituent(
                index_code="SX5E",
                name=name,
                wiki_title=title,
                wiki_language="en",
                local_ticker=yahoo_symbol.rpartition(".")[0],
                yahoo_symbol=yahoo_symbol,
                market_code=_yahoo_market(yahoo_symbol),
                sector=sector_of(SectorScheme.GICS, sector_label),
                sector_source=f"GICS : {sector_label}",
                isin=_isin(row[1]),
            )
        )
    return result


def cac_40(wikitext: str) -> list[Constituent]:
    """CAC 40 : société, secteur (Morningstar), sous-secteur GICS, symbole Yahoo."""
    result = []
    for row in rows(table_with(wikitext, 'id="constituents"')):
        yahoo_symbol = plain_text(row[3])
        name, title = _name_and_title(row[0])
        sector_label = plain_text(row[1])
        result.append(
            Constituent(
                index_code="CAC40",
                name=name,
                wiki_title=title,
                wiki_language="en",
                local_ticker=yahoo_symbol.rpartition(".")[0],
                yahoo_symbol=yahoo_symbol,
                market_code=_yahoo_market(yahoo_symbol),
                sector=sector_of(SectorScheme.MORNINGSTAR, sector_label),
                sector_source=f"{sector_label} ; GICS : {plain_text(row[2])}",
            )
        )
    return result


def dax(wikitext: str) -> list[Constituent]:
    """DAX : symbole Yahoo (modèle « FWB link »), logo, société, secteur Prime Standard."""
    result = []
    for row in rows(table_with(wikitext, 'id="constituents"')):
        symbol_templates = templates(row[0])
        if not symbol_templates:
            raise ConstituentListError(f"Symbole illisible : {row[0]}")
        yahoo_symbol = symbol_templates[0].arguments[0]
        name, title = _name_and_title(row[2])
        sector_label = plain_text(row[3])
        result.append(
            Constituent(
                index_code="DAX",
                name=name,
                wiki_title=title,
                wiki_language="en",
                local_ticker=yahoo_symbol.rpartition(".")[0],
                yahoo_symbol=yahoo_symbol,
                market_code=_yahoo_market(yahoo_symbol),
                sector=sector_of(SectorScheme.PRIME_STANDARD, sector_label),
                sector_source=f"Prime Standard : {sector_label}",
            )
        )
    return result


def ftse_100(wikitext: str) -> list[Constituent]:
    """FTSE 100 : société, symbole de la Bourse de Londres, ISIN, sous-secteur ICB."""
    result = []
    for row in rows(table_with(wikitext, 'id="constituents"')):
        ticker = plain_text(row[1]).rstrip(".")
        name, title = _name_and_title(row[0])
        sector_label = plain_text(row[3])
        result.append(
            Constituent(
                index_code="FTSE100",
                name=name,
                wiki_title=title,
                wiki_language="en",
                local_ticker=ticker,
                # « BT.A » s'écrit « BT-A.L » chez Yahoo ; « BA. », « BA.L »
                yahoo_symbol=f"{ticker.replace('.', '-')}.L",
                market_code="LSE",
                sector=sector_of(SectorScheme.ICB, sector_label),
                sector_source=f"ICB : {sector_label}",
                isin=_isin(row[2]),
            )
        )
    return result


def smi(wikitext: str) -> list[Constituent]:
    """SMI : rang, société, secteur, symbole (modèle « SWX3 »), canton, pondération."""
    result = []
    for row in rows(table_with(wikitext, "Canton")):
        symbol_templates = templates(row[3])
        if not symbol_templates:
            raise ConstituentListError(f"Symbole illisible : {row[3]}")
        ticker = symbol_templates[0].arguments[0]
        name, title = _name_and_title(row[1])
        sector_label = plain_text(row[2])
        result.append(
            Constituent(
                index_code="SMI",
                name=name,
                wiki_title=title,
                wiki_language="en",
                local_ticker=ticker,
                yahoo_symbol=f"{ticker}.SW",
                market_code="SIX",
                sector=sector_of(SectorScheme.SMI, sector_label),
                sector_source=f"SIX : {sector_label}",
            )
        )
    return result


def topix_core30(wikitext: str) -> list[Constituent]:
    """TOPIX Core30 (Wikipédia en japonais) : une ligne « * code [[société]] » par valeur."""
    result = []
    for code, title, shown in TOPIX_LINE.findall(wikitext):
        yahoo_symbol = f"{code}.T"
        result.append(
            Constituent(
                index_code="TPXC30",
                name=(shown or title).strip(),
                wiki_title=title.strip(),
                wiki_language="ja",
                local_ticker=code,
                yahoo_symbol=yahoo_symbol,
                market_code="TSE",
                sector=company_sector(yahoo_symbol),
                sector_source="classement Floorlight (activité principale)",
            )
        )
    return result


def nifty_50(wikitext: str) -> list[Constituent]:
    """NIFTY 50 : société, symbole de la NSE, secteur de NSE Indices, date d'entrée."""
    result = []
    for row in rows(table_with(wikitext, 'id="constituents"')):
        ticker = plain_text(row[1])
        name, title = _name_and_title(row[0])
        sector_label = plain_text(row[2])
        result.append(
            Constituent(
                index_code="NIFTY50",
                name=name,
                wiki_title=title,
                wiki_language="en",
                local_ticker=ticker,
                yahoo_symbol=f"{ticker}.NS",
                market_code="NSE",
                sector=sector_of(SectorScheme.NSE, sector_label),
                sector_source=f"NSE Indices : {sector_label}",
            )
        )
    return result


def hang_seng(wikitext: str) -> list[Constituent]:
    """Hang Seng : code de Hong Kong (modèle « SEHK »), société, sous-indice."""
    result = []
    for row in rows(table_with(wikitext, 'id="constituents"')):
        symbol_templates = templates(row[0])
        if not symbol_templates:
            raise ConstituentListError(f"Code illisible : {row[0]}")
        code = symbol_templates[0].arguments[0].zfill(HONG_KONG_CODE_WIDTH)
        yahoo_symbol = f"{code}.HK"
        name, title = _name_and_title(row[1])
        sub_index = plain_text(row[2])
        is_classified_by_source = sub_index != "Commerce & Industry"
        result.append(
            Constituent(
                index_code="HSI",
                name=name,
                wiki_title=title,
                wiki_language="en",
                local_ticker=code,
                yahoo_symbol=yahoo_symbol,
                market_code="HKEX",
                sector=(
                    sector_of(SectorScheme.HANG_SENG, sub_index)
                    if is_classified_by_source
                    else company_sector(yahoo_symbol)
                ),
                sector_source=(
                    f"Hang Seng : {sub_index}"
                    if is_classified_by_source
                    else f"Hang Seng : {sub_index} ; classement Floorlight (activité principale)"
                ),
            )
        )
    return result


def tunindex(wikitext: str) -> list[Constituent]:
    """TUNINDEX (Wikipédia en français) : symbole, société, titres dans l'indice, secteur.

    Aucune source libre ne publie leurs cours : ces valeurs sont simulées (pas de symbole Yahoo).
    """
    result = []
    for row in rows(table_with(wikitext, "Symbole")):
        ticker = plain_text(row[0])
        name, title = _name_and_title(row[1])
        sector_label = plain_text(row[3])
        result.append(
            Constituent(
                index_code="TUNINDEX",
                name=name,
                wiki_title=title,
                wiki_language="fr",
                local_ticker=ticker,
                yahoo_symbol=None,
                market_code="BVMT",
                sector=sector_of(SectorScheme.BVMT, sector_label),
                sector_source=f"Bourse de Tunis : {sector_label}",
            )
        )
    return result
