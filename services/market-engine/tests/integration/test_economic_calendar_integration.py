"""Calendrier économique sur une vraie base : instantané de la migration 0023, route, sources."""

from collections.abc import Callable

from fastapi.testclient import TestClient

AuthorizationHeader = Callable[..., dict[str, str]]
ROUTE = "/api/v1/market/economic-calendar"


def test_the_coming_publications_are_served_in_order_with_their_sources(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    # Horloge des tests : 27/10/2026 14:00 UTC ; 60 jours par défaut, et la veille
    body = api.get(ROUTE, headers=authorization()).json()

    events = body["events"]
    days = [event["day"] for event in events]
    assert days == sorted(days)
    assert days[0] >= "2026-10-26"
    assert days[-1] <= "2026-12-26"
    gdp = next(event for event in events if event["source"] == "BEA_CALENDAR")
    assert gdp == {
        "source": "BEA_CALENDAR",
        "zone": "US",
        "category": "GDP",
        "title": "GDP (Advance Estimate), 3rd Quarter 2026",
        "day": "2026-10-29",
        "startsAt": "2026-10-29T12:30:00Z",
        "isTentative": False,
    }
    # Le jour seul quand la source ne publie pas l'heure (BCE)
    ecb = next(event for event in events if event["source"] == "ECB_CALENDAR")
    assert (ecb["day"], ecb["startsAt"]) == ("2026-10-29", None)
    sources = {source["code"]: source for source in body["sources"]}
    assert set(sources) == {
        "BEA_CALENDAR",
        "EUROSTAT_CALENDAR",
        "SNB_CALENDAR",
        "FOMC_CALENDAR",
        "ECB_CALENDAR",
        "INS_CALENDAR",
    }
    assert sources["FOMC_CALENDAR"]["url"] == (
        "https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm"
    )
    # Les calendriers officiels non lus sont cités, avec la raison
    others = {other["zone"]: other for other in body["otherCalendars"]}
    assert set(others) == {"US", "GB", "JP", "TN"}
    assert "refuse l'accès automatisé" in others["US"]["reason"]


def test_a_longer_horizon_reaches_the_tentative_fomc_meetings(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    body = api.get(ROUTE, params={"days": 120}, headers=authorization()).json()

    fomc = [event for event in body["events"] if event["source"] == "FOMC_CALENDAR"]
    assert [(event["day"], event["isTentative"]) for event in fomc] == [
        ("2026-12-09", False),
        ("2027-01-27", True),
    ]


def test_the_horizon_is_bounded_and_reading_requires_the_market_permission(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    assert api.get(ROUTE, params={"days": 0}, headers=authorization()).status_code == 400
    assert api.get(ROUTE, params={"days": 426}, headers=authorization()).status_code == 400
    assert api.get(ROUTE, headers=authorization("portfolio:manage")).status_code == 403
