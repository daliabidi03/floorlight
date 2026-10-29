"""Indicateurs officiels relevés chaque heure par le processus `official-data` (étape 3, ADR-014).

- Fed de New York : taux effectif des fonds fédéraux et fourchette cible du FOMC, chaque jour ;
- Banque centrale de Tunisie : taux directeur du jour (page d'accueil du site) ;
- Institut National de la Statistique (Tunisie) : inflation sur un an, chaque mois ;
- Banque mondiale : croissance du PIB et chômage de la Tunisie, chaque année ;
- EIA : stocks commerciaux de pétrole brut des États-Unis, chaque semaine.

FRED n'est pas utilisé : il refuse l'agent de Floorlight, son API demande un compte et ses
conditions interdisent de rediffuser le contenu mis en cache. Les prix au comptant de l'EIA non
plus : ils viennent de Refinitiv (LSEG), dont la licence de rediffusion n'est pas vérifiée.

Fonctions de lecture pures : un texte en entrée, des observations datées et sourcées en sortie.
Une page inattendue lève `ValueError` : jamais un chiffre faux.
"""

import csv
import io
import json
import re
from dataclasses import dataclass
from datetime import date, datetime
from html.parser import HTMLParser

from app.domain.macro import (
    PERCENT,
    RATE_DECIMALS,
    Frequency,
    MacroIndicatorKind,
    MacroObservation,
    Zone,
    rate_from_percent,
)

NY_FED_SOURCE = "NY_FED_RATES"
BCT_INDICATORS_SOURCE = "BCT_INDICATORS"
INS_SOURCE = "INS_TUNISIA"
WORLD_BANK_SOURCE = "WORLD_BANK_WDI"
EIA_SOURCE = "EIA_WPSR"

NY_FED_EFFR_URL = "https://markets.newyorkfed.org/api/rates/unsecured/effr/last/{count}.json"
BCT_HOME_URL = "https://www.bct.gov.tn/bct/siteprod/index.jsp"
INS_INFLATION_URL = "https://www.ins.tn/statistiques/90"
WORLD_BANK_URL = "https://api.worldbank.org/v2/country/{country}/indicator/{indicator}"
EIA_WPSR_TABLE1_URL = "https://ir.eia.gov/wpsr/table1.csv"

WORLD_BANK_TUNISIA = "TUN"
WORLD_BANK_INDICATORS = {
    MacroIndicatorKind.GDP_GROWTH: "NY.GDP.MKTP.KD.ZG",
    # Estimation modélisée de l'OIT, reprise par la Banque mondiale
    MacroIndicatorKind.UNEMPLOYMENT: "SL.UEM.TOTL.ZS",
}

# « Taux d'intérêt directeur au 28/10/2026: <b>7,00000</b> % » : accents mal encodés par le site,
# d'où une expression qui ne dépend que des chiffres
BCT_POLICY_RATE = re.compile(
    r"directeur\s+au\s+(\d{2})/(\d{2})/(\d{4})\s*:\s*<b>\s*(\d+,\d+)\s*</b>", re.IGNORECASE
)
INS_ANNUAL_INFLATION_TITLE = "Inflation (glissement Annuel)"
INS_ALL_ITEMS = "Ensemble"
INS_UPDATED = re.compile(r"Mise à jour\s*:\s*(\d{2})-(\d{2})-(\d{4})")
FRENCH_MONTHS = {
    "janvier": 1,
    "février": 2,
    "mars": 3,
    "avril": 4,
    "mai": 5,
    "juin": 6,
    "juillet": 7,
    "août": 8,
    "septembre": 9,
    "octobre": 10,
    "novembre": 11,
    "décembre": 12,
}
EIA_COMMERCIAL_CRUDE = "Commercial (Excluding SPR)"
EIA_WEEK_DATE = "%m/%d/%y"


def parse_ny_fed_policy_rate(text: str) -> MacroObservation:
    """Dernier jour publié : le milieu de la fourchette cible du FOMC, comme la série de la BRI
    (3,75 à 4,00 % → 3,875 %), pour le mois en cours, daté du jour."""
    rates = json.loads(text)["refRates"]
    if not rates:
        raise ValueError("aucun taux publié par la Fed de New York")
    latest = max(rates, key=lambda rate: rate["effectiveDate"])
    day = date.fromisoformat(latest["effectiveDate"])
    midpoint = (float(latest["targetRateFrom"]) + float(latest["targetRateTo"])) / 2
    return MacroObservation(
        Zone.US,
        MacroIndicatorKind.POLICY_RATE,
        Frequency.MONTHLY,
        f"{day.year:04d}-{day.month:02d}",
        round(midpoint / PERCENT, RATE_DECIMALS),
        NY_FED_SOURCE,
        observed_on=day,
    )


def parse_bct_policy_rate(html: str) -> MacroObservation:
    """Taux directeur de la BCT, affiché chaque jour sur la page d'accueil de son site."""
    match = BCT_POLICY_RATE.search(html)
    if match is None:
        raise ValueError("taux directeur introuvable sur la page de la BCT")
    day_text, month_text, year_text, percent = match.groups()
    day = date(int(year_text), int(month_text), int(day_text))
    return MacroObservation(
        Zone.TUNISIA,
        MacroIndicatorKind.POLICY_RATE,
        Frequency.MONTHLY,
        f"{day.year:04d}-{day.month:02d}",
        rate_from_percent(percent.replace(",", ".")),
        BCT_INDICATORS_SOURCE,
        observed_on=day,
    )


def parse_ins_inflation(html: str) -> list[MacroObservation]:
    """Inflation sur un an (« glissement annuel »), ligne « Ensemble » du tableau de l'INS, avec
    la date de mise à jour de la page, que sa licence demande de citer."""
    start = html.find(INS_ANNUAL_INFLATION_TITLE)
    if start < 0:
        raise ValueError("tableau de l'inflation annuelle introuvable sur la page de l'INS")
    tables = _TableReader.read(html[start:])
    if not tables:
        raise ValueError("tableau de l'inflation annuelle vide")
    rows = tables[0]
    header = next((row for row in rows if any(_month_period(cell) for cell in row)), None)
    all_items = next((row for row in rows if row and row[0].strip() == INS_ALL_ITEMS), None)
    if header is None or all_items is None:
        raise ValueError("ligne « Ensemble » ou mois introuvables dans le tableau de l'INS")
    updated = INS_UPDATED.search(html, start)
    updated_on = (
        None
        if updated is None
        else date(int(updated.group(3)), int(updated.group(2)), int(updated.group(1)))
    )
    observations = []
    for month_cell, value in zip(header[1:], all_items[1:], strict=False):
        period = _month_period(month_cell)
        if period is None or not value.strip():
            continue
        observations.append(
            MacroObservation(
                Zone.TUNISIA,
                MacroIndicatorKind.INFLATION,
                Frequency.MONTHLY,
                period,
                rate_from_percent(value.strip()),
                INS_SOURCE,
                source_updated_on=updated_on,
            )
        )
    if not observations:
        raise ValueError("aucun chiffre d'inflation dans le tableau de l'INS")
    return observations


def parse_world_bank_indicator(text: str, kind: MacroIndicatorKind) -> list[MacroObservation]:
    """Une série annuelle de la Banque mondiale (API v2, JSON) ; années sans chiffre ignorées."""
    document = json.loads(text)
    if not isinstance(document, list) or len(document) < 2 or document[1] is None:
        raise ValueError("réponse inattendue de la Banque mondiale")
    meta, values = document[0], document[1]
    updated_text = meta.get("lastupdated")
    updated_on = None if updated_text is None else date.fromisoformat(updated_text)
    return [
        MacroObservation(
            Zone.TUNISIA,
            kind,
            Frequency.ANNUAL,
            str(item["date"]),
            rate_from_percent(str(item["value"])),
            WORLD_BANK_SOURCE,
            source_updated_on=updated_on,
        )
        for item in values
        if item.get("value") is not None and item.get("countryiso3code") == WORLD_BANK_TUNISIA
    ]


@dataclass(frozen=True, slots=True)
class WeeklyStocks:
    """Stocks commerciaux de pétrole brut des États-Unis (hors réserve stratégique), en
    millions de barils, à la fin d'une semaine et de la précédente."""

    week_end: date
    value: float
    previous_week_end: date
    previous_value: float


def parse_eia_crude_stocks(text: str) -> WeeklyStocks:
    """Table 1 du Weekly Petroleum Status Report : ligne « Commercial (Excluding SPR) »."""
    rows = list(csv.reader(io.StringIO(text)))
    if not rows or len(rows[0]) < 3:
        raise ValueError("table 1 de l'EIA inattendue")
    header = rows[0]
    week_end = datetime.strptime(header[1], EIA_WEEK_DATE).date()
    previous_week_end = datetime.strptime(header[2], EIA_WEEK_DATE).date()
    for row in rows[1:]:
        if row and row[0] == EIA_COMMERCIAL_CRUDE:
            return WeeklyStocks(week_end, float(row[1]), previous_week_end, float(row[2]))
    raise ValueError("ligne des stocks commerciaux introuvable dans la table 1 de l'EIA")


def _month_period(cell: str) -> str | None:
    """« septembre 2026 » → « 2026-09 » ; None pour une autre cellule."""
    parts = cell.strip().lower().split()
    if len(parts) != 2 or parts[0] not in FRENCH_MONTHS or not parts[1].isdigit():
        return None
    return f"{int(parts[1]):04d}-{FRENCH_MONTHS[parts[0]]:02d}"


class _TableReader(HTMLParser):
    """Les tableaux d'une page HTML : lignes de cellules (th et td), texte seulement."""

    def __init__(self) -> None:
        super().__init__()
        self.tables: list[list[list[str]]] = []
        self._depth = 0
        self._row: list[str] | None = None
        self._cell: list[str] | None = None

    @classmethod
    def read(cls, html: str) -> list[list[list[str]]]:
        reader = cls()
        reader.feed(html)
        return reader.tables

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag == "table":
            self._depth += 1
            self.tables.append([])
        elif tag == "tr" and self._depth:
            self._row = []
        elif tag in {"td", "th"} and self._row is not None:
            self._cell = []

    def handle_endtag(self, tag: str) -> None:
        if tag == "table" and self._depth:
            self._depth -= 1
        elif tag in {"td", "th"} and self._cell is not None and self._row is not None:
            self._row.append("".join(self._cell).strip())
            self._cell = None
        elif tag == "tr" and self._row is not None:
            self.tables[-1].append(self._row)
            self._row = None

    def handle_data(self, data: str) -> None:
        if self._cell is not None:
            self._cell.append(data)
