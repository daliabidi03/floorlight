"""Les banques du stress test européen à travers l'API (EXT-172, EXT-173) : liste, fiche,
stress test et comparaison à l'EBA, droits."""

from fastapi.testclient import TestClient

from app.core.config import API_PREFIX
from floorlight_auth.testing import TokenFactory

PERMISSION = "stress_test:run"


def bearer(factory: TokenFactory, *permissions: str) -> dict[str, str]:
    token = factory.issue(roles=["ANALYST"], permissions=list(permissions), accountType="CLIENT")
    return {"Authorization": f"Bearer {token}"}


def test_the_eba_banks_are_listed_in_euros_with_their_country(
    client: TestClient, token_factory: TokenFactory
) -> None:
    banks = client.get(
        f"{API_PREFIX}/international-banks", headers=bearer(token_factory, PERMISSION)
    ).json()

    assert len(banks) >= 50
    assert {bank["currency"] for bank in banks} == {"EUR"}
    bnp = next(bank for bank in banks if bank["name"].startswith("BNP Paribas"))
    assert bnp["country"] == "FR"
    assert bnp["code"].startswith("EBA-")
    detail = client.get(
        f"{API_PREFIX}/banks/{bnp['code']}", headers=bearer(token_factory, PERMISSION)
    ).json()
    assert "transparence 2025" in detail["source"]["name"]
    assert detail["reported"] == []


def test_the_comparison_says_how_close_we_are_to_the_eba_and_why(
    client: TestClient, token_factory: TokenFactory
) -> None:
    answer = client.get(
        f"{API_PREFIX}/supervisory-comparisons", headers=bearer(token_factory, PERMISSION)
    ).json()

    assert len(answer["banks"]) >= 50
    assert answer["answer"].startswith(f"Sur {len(answer['banks'])} banques")
    assert -1 <= answer["rankCorrelation"] <= 1
    assert len(answer["sources"]) == 3
    row = answer["banks"][0]
    assert row["gap"] == round(row["ourDepletion"] - row["ebaDepletion"], 2)
    assert row["reason"]


def test_a_role_without_the_permission_is_refused(
    client: TestClient, token_factory: TokenFactory
) -> None:
    for route in ("international-banks", "supervisory-comparisons"):
        url = f"{API_PREFIX}/{route}"
        assert client.get(url, headers=bearer(token_factory, "market:read")).status_code == 403
        assert client.get(url).status_code == 401
