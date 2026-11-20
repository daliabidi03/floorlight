"""Les crises rejouées à travers l'API (EXT-163, EXT-164) : liste, fiche, sources, droits."""

from fastapi.testclient import TestClient

from app.core.config import API_PREFIX
from floorlight_auth.testing import TokenFactory

ROUTE = f"{API_PREFIX}/crises"


def bearer(factory: TokenFactory, *permissions: str) -> dict[str, str]:
    token = factory.issue(roles=["ANALYST"], permissions=list(permissions), accountType="CLIENT")
    return {"Authorization": f"Bearer {token}"}


def test_the_crises_come_from_the_oldest_with_their_country_and_dates(
    client: TestClient, token_factory: TokenFactory
) -> None:
    crises = client.get(ROUTE, headers=bearer(token_factory, "stress_test:run")).json()

    years = [crisis["firstYear"] for crisis in crises]
    assert years == sorted(years)
    codes = [crisis["code"] for crisis in crises]
    assert {"ASIA_1997", "TUNISIA_2011", "TOURISM_2015", "BANKS_2023"} <= set(codes)
    tunisia = next(crisis for crisis in crises if crisis["code"] == "TUNISIA_2011")
    assert tunisia["country"] == "Tunisie"
    assert (tunisia["firstYear"], tunisia["lastYear"]) == (2011, 2013)


def test_a_sheet_tells_the_story_with_its_sources(
    client: TestClient, token_factory: TokenFactory
) -> None:
    sheet = client.get(
        f"{ROUTE}/BANKS_2023", headers=bearer(token_factory, "stress_test:run")
    ).json()

    assert 3 <= len(sheet["references"]) <= 5
    run = next(figure for figure in sheet["citedFigures"] if "9 mars" in figure["label"])
    assert run["page"] == "p. 18"
    assert sheet["references"][run["reference"]]["url"].startswith(
        "https://www.federalreserve.gov/"
    )
    shocks = {shock["variable"]: shock["values"] for shock in sheet["shocks"]}
    assert shocks["DEPOSIT_RUN"] == [22.8]
    assert sheet["timeline"]


def test_a_reader_of_published_tests_reads_the_sheets_too(
    client: TestClient, token_factory: TokenFactory
) -> None:
    headers = bearer(token_factory, "stress_results:read")

    assert client.get(f"{ROUTE}/TUNISIA_2011", headers=headers).status_code == 200


def test_an_unknown_crisis_and_a_role_without_access_are_refused(
    client: TestClient, token_factory: TokenFactory
) -> None:
    assert (
        client.get(f"{ROUTE}/UNKNOWN_1900", headers=bearer(token_factory, "stress_test:run"))
    ).status_code == 404
    assert client.get(ROUTE, headers=bearer(token_factory, "market:read")).status_code == 403
    assert client.get(ROUTE).status_code == 401
