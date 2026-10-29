"""Collecte quotidienne du calendrier économique officiel (étape 3d, ADR-014 D6).

Sept questions par jour (deux pour la BNS, qui publie un fichier par année). Un calendrier ne
change que quelques fois par an : le relire chaque jour suffit, sans charger les serveurs. Une
source qui ne répond pas, ou dont la page a changé, garde son calendrier déjà connu.
"""

import logging
from collections.abc import Callable, Mapping
from dataclasses import dataclass, field
from datetime import datetime, timedelta

import httpx2

from app.services.data_source_repository import DataSourceRepository
from app.services.economic_calendar_sources import (
    BEA_ICS_URL,
    BEA_SOURCE,
    ECB_SOURCE,
    ECB_URL,
    EUROSTAT_ICS_PARAMETERS,
    EUROSTAT_ICS_URL,
    EUROSTAT_SOURCE,
    FOMC_SOURCE,
    FOMC_URL,
    INS_SOURCE,
    INS_URL,
    SNB_ICS_URLS,
    SNB_SOURCE,
    EconomicEvent,
    parse_bea,
    parse_ecb,
    parse_eurostat,
    parse_fomc,
    parse_ins,
    parse_snb,
)
from app.services.economic_event_repository import EconomicEventRepository

_logger = logging.getLogger(__name__)

# Gardés : la semaine écoulée (« publié il y a 2 jours ») et les 14 mois à venir
PAST_DAYS_KEPT = 7
FUTURE_DAYS_KEPT = 425


@dataclass(slots=True)
class CalendarCollectionReport:
    saved: dict[str, int] = field(default_factory=dict)
    failures: dict[str, str] = field(default_factory=dict)


class EconomicCalendarCollector:
    def __init__(
        self,
        client: httpx2.Client,
        events: EconomicEventRepository,
        sources: DataSourceRepository,
        now: Callable[[], datetime],
    ) -> None:
        self.client = client
        self.events = events
        self.sources = sources
        self.now = now

    def collect(self) -> CalendarCollectionReport:
        report = CalendarCollectionReport()
        readers: Mapping[str, Callable[[], list[EconomicEvent]]] = {
            BEA_SOURCE: lambda: parse_bea(self._text(BEA_ICS_URL)),
            EUROSTAT_SOURCE: lambda: parse_eurostat(
                self._text(EUROSTAT_ICS_URL, EUROSTAT_ICS_PARAMETERS)
            ),
            SNB_SOURCE: lambda: [
                event for url in SNB_ICS_URLS for event in parse_snb(self._text(url))
            ],
            FOMC_SOURCE: lambda: parse_fomc(self._text(FOMC_URL), self.now().date()),
            ECB_SOURCE: lambda: parse_ecb(self._text(ECB_URL)),
            INS_SOURCE: lambda: parse_ins(self._text(INS_URL)),
        }
        today = self.now().date()
        first_day = today - timedelta(days=PAST_DAYS_KEPT)
        last_day = today + timedelta(days=FUTURE_DAYS_KEPT)
        for source, read in readers.items():
            try:
                events = [event for event in read() if first_day <= event.day <= last_day]
            except (httpx2.HTTPError, ValueError, KeyError) as error:
                report.failures[source] = type(error).__name__
                _logger.warning(
                    "calendrier officiel non lu", extra={"source": source, "error": str(error)}
                )
                continue
            self.events.replace_source(source, events)
            self.sources.mark_retrieved(source, self.now())
            report.saved[source] = len(events)
        _logger.info(
            "calendrier économique relevé",
            extra={"saved": report.saved, "failures": report.failures},
        )
        return report

    def _text(self, url: str, params: Mapping[str, str] | None = None) -> str:
        response = self.client.get(url, params=dict(params or {}))
        response.raise_for_status()
        return response.text
