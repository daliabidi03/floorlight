"""Schéma de `GET /economic-calendar` : publications et décisions à venir, avec leurs sources."""

from datetime import date, datetime

from pydantic import Field

from app.domain.macro import Zone
from app.schemas.candles import DataSourceResponse, to_source_response
from app.schemas.catalogue import CamelModel
from app.services.economic_calendar_service import EconomicCalendar
from app.services.economic_calendar_sources import EventCategory


class EconomicEventResponse(CamelModel):
    source: str = Field(description="Code de la source (voir `sources`)", examples=["BEA_CALENDAR"])
    zone: Zone
    category: EventCategory = Field(
        description="CENTRAL_BANK (décision de politique monétaire), GDP, INFLATION, EMPLOYMENT"
    )
    title: str = Field(
        description="Titre publié par la source, dans sa langue",
        examples=["GDP (Advance Estimate), 3rd Quarter 2026"],
    )
    day: date = Field(description="Jour de la publication (UTC quand l'heure est connue)")
    starts_at: datetime | None = Field(
        description="Heure de la publication quand la source la donne ; vide sinon, jamais devinée"
    )
    is_tentative: bool = Field(
        description="Date provisoire selon la source (FOMC : jusqu'à la réunion précédente)"
    )


class OtherCalendarResponse(CamelModel):
    zone: Zone
    name: str
    url: str
    reason: str = Field(description="Pourquoi ce calendrier officiel n'est pas lu par Floorlight")


class EconomicCalendarResponse(CamelModel):
    events: list[EconomicEventResponse] = Field(
        description="De la veille aux jours demandés, dans l'ordre chronologique"
    )
    sources: list[DataSourceResponse] = Field(
        description="Calendriers lus, avec leur lien officiel, leur licence et leur date de relevé"
    )
    other_calendars: list[OtherCalendarResponse] = Field(
        description="Calendriers officiels donnés en lien seulement"
    )


def to_economic_calendar_response(calendar: EconomicCalendar) -> EconomicCalendarResponse:
    return EconomicCalendarResponse(
        events=[
            EconomicEventResponse(
                source=event.source,
                zone=event.zone,
                category=event.category,
                title=event.title,
                day=event.day,
                starts_at=event.starts_at,
                is_tentative=event.is_tentative,
            )
            for event in calendar.events
        ],
        sources=[to_source_response(source) for source in calendar.sources],
        other_calendars=[
            OtherCalendarResponse(
                zone=other.zone, name=other.name, url=other.url, reason=other.reason
            )
            for other in calendar.other_calendars
        ],
    )
