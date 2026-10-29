"""Calendrier économique officiel (UI-06, étape 3d, ADR-014 D6) : les publications et décisions à
venir, avec leurs sources ; les calendriers officiels qui ne se lisent pas par programme sont
donnés en lien, avec la raison."""

from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime, timedelta

from app.domain.macro import Zone
from app.services.data_source_repository import DataSource, DataSourceRepository
from app.services.economic_calendar_sources import EconomicEvent
from app.services.economic_event_repository import EconomicEventRepository

# La veille aussi : une publication de ce matin reste visible (« publié il y a 3 h »)
PAST_DAYS_SHOWN = 1


@dataclass(frozen=True, slots=True)
class OtherCalendar:
    """Un calendrier officiel seulement cité : où le consulter, et pourquoi il n'est pas lu."""

    zone: Zone
    name: str
    url: str
    reason: str


OTHER_CALENDARS = (
    OtherCalendar(
        Zone.US,
        "Bureau of Labor Statistics : emploi et inflation (CPI) des États-Unis",
        "https://www.bls.gov/schedule/news_release/",
        "Le site du BLS refuse l'accès automatisé (« bot activity … is prohibited »).",
    ),
    OtherCalendar(
        Zone.UNITED_KINGDOM,
        "Banque d'Angleterre : réunions du Comité de politique monétaire",
        "https://www.bankofengland.co.uk/monetary-policy/upcoming-mpc-dates",
        "Ses conditions limitent la réutilisation à un usage personnel ou interne.",
    ),
    OtherCalendar(
        Zone.JAPAN,
        "Banque du Japon : réunions de politique monétaire",
        "https://www.boj.or.jp/en/mopo/mpmsche_minu/index.htm",
        "Calendrier publié en page web seulement, sans format lisible par programme vérifié.",
    ),
    OtherCalendar(
        Zone.TUNISIA,
        "Banque centrale de Tunisie : décisions du Conseil d'administration",
        "https://www.bct.gov.tn/bct/siteprod/index.jsp",
        "La BCT ne publie pas à l'avance les dates de ses réunions ; ses décisions paraissent "
        "en communiqué.",
    ),
)


@dataclass(frozen=True, slots=True)
class EconomicCalendar:
    events: list[EconomicEvent]
    sources: list[DataSource]
    other_calendars: tuple[OtherCalendar, ...]


class EconomicCalendarService:
    def __init__(
        self,
        events: EconomicEventRepository,
        sources: DataSourceRepository,
        now: Callable[[], datetime],
    ) -> None:
        self.events = events
        self.sources = sources
        self.now = now

    def upcoming(self, days: int) -> EconomicCalendar:
        today = self.now().date()
        events = self.events.between(
            today - timedelta(days=PAST_DAYS_SHOWN), today + timedelta(days=days)
        )
        cited = {event.source for event in events}
        return EconomicCalendar(events, self.sources.find_all(cited), OTHER_CALENDARS)
