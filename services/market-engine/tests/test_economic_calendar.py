"""Calendrier économique officiel (étape 3d, ADR-014 D6) : lecture des six calendriers, sur des
extraits fidèles récupérés le 29/10/2026, puis collecte quotidienne."""

from collections.abc import Callable, Sequence
from datetime import UTC, date, datetime
from pathlib import Path

import httpx2
import pytest

from app.domain.macro import Zone
from app.services.data_source_repository import DataSourceRepository
from app.services.economic_calendar_collector import EconomicCalendarCollector
from app.services.economic_calendar_sources import (
    BEA_SOURCE,
    ECB_SOURCE,
    EUROSTAT_SOURCE,
    FOMC_SOURCE,
    INS_SOURCE,
    SNB_SOURCE,
    EconomicEvent,
    EventCategory,
    parse_bea,
    parse_ecb,
    parse_eurostat,
    parse_fomc,
    parse_ins,
    parse_snb,
)
from app.services.economic_event_repository import EconomicEventRepository

FIXTURES = Path(__file__).parent / "fixtures" / "calendar"
TODAY = date(2026, 10, 29)
NOW = datetime(2026, 10, 29, 9, 45, tzinfo=UTC)


def read(name: str) -> str:
    return (FIXTURES / name).read_text(encoding="utf-8")


def upcoming(events: list[EconomicEvent]) -> list[EconomicEvent]:
    return sorted((event for event in events if event.day >= TODAY), key=lambda e: e.day)


class TestCalendars:
    def test_bea_gives_the_hour_of_the_gdp_and_of_the_pce_inflation(self) -> None:
        events = upcoming(parse_bea(read("bea.ics")))

        gdp, pce = events[0], events[1]
        assert (gdp.title, gdp.category) == (
            "GDP (Advance Estimate), 3rd Quarter 2026",
            EventCategory.GDP,
        )
        # 8:30 à Washington = 12:30 UTC, publié tel quel par le fichier ICS
        assert gdp.starts_at == datetime(2026, 10, 29, 12, 30, tzinfo=UTC)
        assert pce.category is EventCategory.INFLATION
        assert pce.title.startswith("Personal Income and Outlays")
        assert {event.zone for event in events} == {Zone.US}
        # Les autres publications du BEA (commerce extérieur…) ne sont pas retenues
        assert not any("International Trade" in event.title for event in events)

    def test_eurostat_keeps_euro_indicators_only_and_gives_the_day_only(self) -> None:
        events = upcoming(parse_eurostat(read("eurostat.ics")))

        assert [(event.day, event.category) for event in events[:3]] == [
            (date(2026, 10, 30), EventCategory.GDP),
            (date(2026, 10, 30), EventCategory.EMPLOYMENT),
            (date(2026, 11, 4), EventCategory.INFLATION),
        ]
        # Le calendrier ne publie que le jour : aucune heure inventée
        assert {event.starts_at for event in events} == {None}
        assert not any(event.title.startswith("Industrial production") for event in events)

    def test_the_swiss_assessment_is_converted_from_zurich_time(self) -> None:
        [assessment] = upcoming(parse_snb(read("snb-2026.ics")))

        assert assessment.title == "Monetary policy assessment of 10 December 2026 (press release)"
        # 09:30 à Zurich en hiver (UTC+1) = 08:30 UTC
        assert assessment.starts_at == datetime(2026, 12, 10, 8, 30, tzinfo=UTC)
        assert assessment.category is EventCategory.CENTRAL_BANK

    def test_only_the_next_fomc_meeting_is_confirmed(self) -> None:
        events = upcoming(parse_fomc(read("fomc.html"), TODAY))

        assert events[0].day == date(2026, 12, 9)
        assert events[0].title == "FOMC meeting, with Summary of Economic Projections"
        assert events[0].is_tentative is False
        # « Each meeting date is tentative until confirmed at the meeting immediately preceding it »
        assert all(event.is_tentative for event in events[1:])
        assert events[1].day == date(2027, 1, 27)
        assert events[1].title == "FOMC meeting"
        # La réunion « notation vote » d'août 2025 n'a pas de date à deux jours : écartée
        assert date(2025, 8, 22) not in {e.day for e in parse_fomc(read("fomc.html"), TODAY)}

    def test_only_the_ecb_decision_days_are_kept(self) -> None:
        events = parse_ecb(read("ecb.html"))

        assert [event.day for event in events[:2]] == [date(2026, 10, 29), date(2026, 12, 17)]
        # Ni le premier jour de la réunion, ni les réunions sans décision de politique monétaire
        assert date(2026, 12, 16) not in {event.day for event in events}
        assert date(2026, 11, 25) not in {event.day for event in events}

    def test_the_ins_calendar_gives_each_published_period(self) -> None:
        events = parse_ins(read("ins.html"))

        prices = [e for e in events if e.category is EventCategory.INFLATION]
        assert (prices[0].title, prices[0].day) == (
            "Indice des prix à la consommation familiale (Oct-2026)",
            date(2026, 11, 5),
        )
        assert {e.category for e in events} == {
            EventCategory.GDP,
            EventCategory.EMPLOYMENT,
            EventCategory.INFLATION,
        }
        assert {e.zone for e in events} == {Zone.TUNISIA}

    @pytest.mark.parametrize(
        "read_page",
        [
            lambda: parse_bea("<html>maintenance</html>"),
            lambda: parse_fomc("<html>maintenance</html>", TODAY),
            lambda: parse_ecb("<html>maintenance</html>"),
            lambda: parse_ins("<html>maintenance</html>"),
        ],
    )
    def test_an_unexpected_page_gives_no_event_rather_than_a_wrong_one(
        self, read_page: Callable[[], object]
    ) -> None:
        with pytest.raises(ValueError):
            read_page()


class MemoryEvents(EconomicEventRepository):
    def __init__(self) -> None:
        self.by_source: dict[str, list[EconomicEvent]] = {}

    def replace_source(self, source: str, events: Sequence[EconomicEvent]) -> None:
        self.by_source[source] = list(events)


class MemorySources(DataSourceRepository):
    def __init__(self) -> None:
        self.retrieved: dict[str, datetime] = {}

    def mark_retrieved(self, code: str, retrieved_at: datetime) -> None:
        self.retrieved[code] = retrieved_at


def serve(failing_host: str | None = None) -> tuple[httpx2.Client, list[httpx2.Request]]:
    received: list[httpx2.Request] = []
    files = {
        "www.bea.gov": "bea.ics",
        "ec.europa.eu": "eurostat.ics",
        "www.snb.ch": "snb-2026.ics",
        "www.federalreserve.gov": "fomc.html",
        "www.ecb.europa.eu": "ecb.html",
        "www.ins.tn": "ins.html",
    }

    def answer(request: httpx2.Request) -> httpx2.Response:
        received.append(request)
        if request.url.host == failing_host:
            return httpx2.Response(503)
        return httpx2.Response(200, text=read(files[request.url.host]))

    return httpx2.Client(transport=httpx2.MockTransport(answer)), received


def test_each_calendar_is_read_and_replaced_within_its_window() -> None:
    client, received = serve()
    events, sources = MemoryEvents(), MemorySources()

    report = EconomicCalendarCollector(client, events, sources, lambda: NOW).collect()

    assert report.failures == {}
    assert set(report.saved) == {
        BEA_SOURCE,
        EUROSTAT_SOURCE,
        SNB_SOURCE,
        FOMC_SOURCE,
        ECB_SOURCE,
        INS_SOURCE,
    }
    # Sept questions : deux fichiers pour la BNS (un par année)
    assert len(received) == 7
    # La semaine écoulée et les 14 mois à venir : ni les réunions de 2025, ni celles d'avant
    assert all(
        date(2026, 10, 22) <= event.day <= date(2027, 12, 28)
        for kept in events.by_source.values()
        for event in kept
    )
    assert set(sources.retrieved) == set(report.saved)


def test_a_calendar_that_does_not_answer_keeps_its_known_events() -> None:
    client, _ = serve(failing_host="www.federalreserve.gov")
    events, sources = MemoryEvents(), MemorySources()

    report = EconomicCalendarCollector(client, events, sources, lambda: NOW).collect()

    assert report.failures == {FOMC_SOURCE: "HTTPStatusError"}
    assert FOMC_SOURCE not in events.by_source
    assert FOMC_SOURCE not in sources.retrieved
    assert ECB_SOURCE in report.saved
