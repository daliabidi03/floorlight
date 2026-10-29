"""Calendrier économique officiel (étape 3d, ADR-014 D6) : lecture des calendriers publiés.

Six calendriers lisibles par programme, chacun cité avec son lien :
- BEA (États-Unis) : PIB et revenus et dépenses des ménages (inflation PCE), fichier ICS ;
- Eurostat (zone euro) : estimations rapides du PIB et de l'inflation, chômage, fichier ICS ;
- BNS (Suisse) : évaluations de politique monétaire, fichier ICS ;
- Fed (États-Unis) : réunions du FOMC, page HTML ;
- BCE (zone euro) : réunions de politique monétaire du Conseil des gouverneurs, page HTML ;
- INS (Tunisie) : comptes nationaux, chômage, indice des prix, page HTML.

Une heure n'est donnée que si la source la publie : un calendrier qui ne donne que le jour
(Eurostat, Fed, BCE, INS) donne un événement « du jour », sans heure inventée.

Fonctions de lecture pures : un texte en entrée, des événements en sortie. Une page inattendue lève
`ValueError` : jamais un événement faux.
"""

import re
from dataclasses import dataclass
from datetime import UTC, date, datetime
from enum import StrEnum
from html.parser import HTMLParser
from zoneinfo import ZoneInfo

from app.domain.macro import Zone

BEA_SOURCE = "BEA_CALENDAR"
EUROSTAT_SOURCE = "EUROSTAT_CALENDAR"
SNB_SOURCE = "SNB_CALENDAR"
FOMC_SOURCE = "FOMC_CALENDAR"
ECB_SOURCE = "ECB_CALENDAR"
INS_SOURCE = "INS_CALENDAR"

BEA_ICS_URL = "https://www.bea.gov/news/schedule/ics/online-calendar-subscription.ics"
EUROSTAT_ICS_URL = "https://ec.europa.eu/eurostat/o/calendars/eventsIcal"
EUROSTAT_ICS_PARAMETERS = {"theme": "0", "category": "0"}
SNB_ICS_URLS = (
    "https://www.snb.ch/public/ical/calendar/en/872f3023-70ea-42a9-8c27-524da3533fb7.ics",
    "https://www.snb.ch/public/ical/calendar/en/ac3d067c-1b93-475e-9d22-56045798603d.ics",
)
FOMC_URL = "https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm"
ECB_URL = "https://www.ecb.europa.eu/press/calendars/mgcgc/html/index.en.html"
INS_URL = "https://www.ins.tn/calendar"


class EventCategory(StrEnum):
    CENTRAL_BANK = "CENTRAL_BANK"  # décision de politique monétaire
    GDP = "GDP"
    INFLATION = "INFLATION"
    EMPLOYMENT = "EMPLOYMENT"


@dataclass(frozen=True, slots=True)
class EconomicEvent:
    """Une publication ou une décision à venir. `starts_at` (UTC) quand la source donne l'heure,
    sinon `day` seul, dans le fuseau de la source."""

    source: str
    external_id: str
    zone: Zone
    category: EventCategory
    title: str
    day: date
    starts_at: datetime | None
    is_tentative: bool = False


# --- Fichiers ICS (RFC 5545) ------------------------------------------------------------------


def read_ics(text: str) -> list[dict[str, tuple[dict[str, str], str]]]:
    """Les événements d'un fichier ICS : pour chaque propriété, ses paramètres et sa valeur."""
    unfolded = re.sub(r"\r?\n[ \t]", "", text)
    if "BEGIN:VCALENDAR" not in unfolded:
        raise ValueError("fichier ICS attendu")
    events = []
    for block in unfolded.split("BEGIN:VEVENT")[1:]:
        fields: dict[str, tuple[dict[str, str], str]] = {}
        for line in block.split("END:VEVENT")[0].splitlines():
            if ":" not in line:
                continue
            key, value = line.split(":", 1)
            name, *parameters = key.split(";")
            fields[name] = (
                dict(parameter.split("=", 1) for parameter in parameters if "=" in parameter),
                value,
            )
        events.append(fields)
    return events


def _ics_text(value: str) -> str:
    return value.replace("\\,", ",").replace("\\;", ";").replace("\\n", " ").strip()


def _ics_start(field: tuple[dict[str, str], str]) -> tuple[date, datetime | None]:
    parameters, value = field
    if parameters.get("VALUE") == "DATE" or len(value) == len("20261030"):
        return datetime.strptime(value, "%Y%m%d").date(), None
    if value.endswith("Z"):
        moment = datetime.strptime(value, "%Y%m%dT%H%M%SZ").replace(tzinfo=UTC)
    else:
        zone = ZoneInfo(parameters.get("TZID", "UTC"))
        moment = datetime.strptime(value, "%Y%m%dT%H%M%S").replace(tzinfo=zone).astimezone(UTC)
    return moment.date(), moment


class CategoryRule:
    """Les publications retenues d'un calendrier : (début du titre, catégorie), et le libellé
    que doit porter l'événement (Eurostat : « Euro indicators release »)."""

    def __init__(
        self, rules: tuple[tuple[str, EventCategory], ...], required_label: str = ""
    ) -> None:
        self.rules = rules
        self.required_label = required_label

    def __call__(self, title: str, labels: str) -> EventCategory | None:
        if self.required_label not in labels:
            return None
        for prefix, category in self.rules:
            if title.startswith(prefix):
                return category
        return None


def _ics_events(
    text: str, source: str, zone: Zone, category_of: CategoryRule
) -> list[EconomicEvent]:
    events = []
    for fields in read_ics(text):
        if "SUMMARY" not in fields or "DTSTART" not in fields:
            continue
        title = _ics_text(fields["SUMMARY"][1])
        labels = _ics_text(fields.get("X-CATEGORY", ({}, ""))[1])
        category = category_of(title, labels)
        if category is None:
            continue
        day, starts_at = _ics_start(fields["DTSTART"])
        uid = fields.get("UID", ({}, f"{title}-{day.isoformat()}"))[1]
        events.append(EconomicEvent(source, uid, zone, category, title, day, starts_at))
    return events


BEA_RULE = CategoryRule(
    (
        ("GDP (", EventCategory.GDP),
        ("Gross Domestic Product", EventCategory.GDP),
        # Revenus et dépenses des ménages : l'inflation PCE que suit la Fed
        ("Personal Income and Outlays", EventCategory.INFLATION),
    )
)
EUROSTAT_RULE = CategoryRule(
    (
        ("Preliminary flash estimate GDP", EventCategory.GDP),
        ("Flash estimate GDP", EventCategory.GDP),
        ("GDP main aggregates", EventCategory.GDP),
        ("Flash estimate inflation", EventCategory.INFLATION),
        ("Inflation (HICP)", EventCategory.INFLATION),
        ("Unemployment", EventCategory.EMPLOYMENT),
    ),
    required_label="Euro indicators release",
)
SNB_RULE = CategoryRule(
    (("Monetary policy assessment", EventCategory.CENTRAL_BANK),),
)


def parse_bea(text: str) -> list[EconomicEvent]:
    return _ics_events(text, BEA_SOURCE, Zone.US, BEA_RULE)


def parse_eurostat(text: str) -> list[EconomicEvent]:
    return _ics_events(text, EUROSTAT_SOURCE, Zone.EUROZONE, EUROSTAT_RULE)


def parse_snb(text: str) -> list[EconomicEvent]:
    """Évaluations de la BNS : le communiqué seulement (la conférence suit, le même jour)."""
    return [
        event
        for event in _ics_events(text, SNB_SOURCE, Zone.SWITZERLAND, SNB_RULE)
        if "(press release)" in event.title
    ]


# --- Pages HTML -------------------------------------------------------------------------------

ENGLISH_MONTHS = {
    name: number
    for number, name in enumerate(
        (
            "January",
            "February",
            "March",
            "April",
            "May",
            "June",
            "July",
            "August",
            "September",
            "October",
            "November",
            "December",
        ),
        start=1,
    )
}
FOMC_YEAR = re.compile(r"(\d{4}) FOMC Meetings")
FOMC_MEETING = re.compile(
    r"fomc-meeting__month[^>]*><strong>([A-Za-z/]+)</strong></div>\s*"
    r'<div class="fomc-meeting__date[^>]*>\s*(\d{1,2})-(\d{1,2})(\*?)\s*</div>'
)
ECB_MEETING = re.compile(r"<dt>\s*(\d{2})/(\d{2})/(\d{4})\s*</dt>\s*<dd>\s*([^<]+)")
ECB_DECISION_DAY = ("monetary policy meeting", "followed by press conference")


def parse_fomc(html: str, today: date) -> list[EconomicEvent]:
    """Réunions du FOMC : la décision est annoncée le second jour. « Chaque date reste provisoire
    jusqu'à sa confirmation à la réunion précédente » (Fed) : seule la prochaine est confirmée."""
    parts = FOMC_YEAR.split(html)
    meetings: list[tuple[date, bool]] = []
    for index in range(1, len(parts), 2):
        year = int(parts[index])
        for match in FOMC_MEETING.finditer(parts[index + 1]):
            month_text, _, last_day, projections = match.groups()
            month = ENGLISH_MONTHS.get(month_text.split("/")[-1])
            if month is None:
                continue
            meetings.append((date(year, month, int(last_day)), projections == "*"))
    if not meetings:
        raise ValueError("aucune réunion du FOMC trouvée sur la page de la Fed")
    upcoming = sorted(day for day, _ in meetings if day >= today)
    next_meeting = upcoming[0] if upcoming else None
    return [
        EconomicEvent(
            FOMC_SOURCE,
            f"FOMC-{day.isoformat()}",
            Zone.US,
            EventCategory.CENTRAL_BANK,
            "FOMC meeting, with Summary of Economic Projections"
            if has_projections
            else "FOMC meeting",
            day,
            None,
            is_tentative=day > today and day != next_meeting,
        )
        for day, has_projections in sorted(set(meetings))
    ]


def parse_ecb(html: str) -> list[EconomicEvent]:
    """Réunions de politique monétaire de la BCE : le jour de la décision et de la conférence."""
    events = [
        EconomicEvent(
            ECB_SOURCE,
            f"ECB-{year}-{month}-{day}",
            Zone.EUROZONE,
            EventCategory.CENTRAL_BANK,
            " ".join(text.split()),
            date(int(year), int(month), int(day)),
            None,
        )
        for day, month, year, text in ECB_MEETING.findall(html)
        if all(words in text for words in ECB_DECISION_DAY)
    ]
    if not ECB_MEETING.search(html):
        raise ValueError("calendrier du Conseil des gouverneurs introuvable sur la page de la BCE")
    return events


INS_ROWS = {
    "Comptabilité nationale": EventCategory.GDP,
    "Taux de chômage": EventCategory.EMPLOYMENT,
    "Indice des prix à la consommation familiale": EventCategory.INFLATION,
}
INS_CELL = re.compile(r"\(([^)]+)\)\s*(\d{2})/(\d{2})/(\d{4})")


def parse_ins(html: str) -> list[EconomicEvent]:
    """Calendrier de diffusion de l'INS : chaque cellule « (Oct-2026) 05/11/2026 » donne la
    période publiée et le jour de sa publication."""
    rows = _HtmlRows.read(html)
    events = []
    for row in rows:
        if not row or row[0] not in INS_ROWS:
            continue
        for cell in row[1:]:
            match = INS_CELL.search(cell)
            if match is None:
                continue
            period, day, month, year = match.groups()
            events.append(
                EconomicEvent(
                    INS_SOURCE,
                    f"{row[0]}-{period}",
                    Zone.TUNISIA,
                    INS_ROWS[row[0]],
                    f"{row[0]} ({period})",
                    date(int(year), int(month), int(day)),
                    None,
                )
            )
    if not events:
        raise ValueError("aucune publication trouvée dans le calendrier de l'INS")
    return events


class _HtmlRows(HTMLParser):
    """Les lignes des tableaux d'une page : texte de chaque cellule, espaces resserrés."""

    def __init__(self) -> None:
        super().__init__()
        self.rows: list[list[str]] = []
        self._row: list[str] | None = None
        self._cell: list[str] | None = None

    @classmethod
    def read(cls, html: str) -> list[list[str]]:
        reader = cls()
        reader.feed(html)
        return reader.rows

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag == "tr":
            self._row = []
        elif tag in {"td", "th"} and self._row is not None:
            self._cell = []

    def handle_endtag(self, tag: str) -> None:
        if tag in {"td", "th"} and self._cell is not None and self._row is not None:
            self._row.append(" ".join(" ".join(self._cell).split()))
            self._cell = None
        elif tag == "tr" and self._row is not None:
            self.rows.append(self._row)
            self._row = None

    def handle_data(self, data: str) -> None:
        if self._cell is not None:
            self._cell.append(data)
