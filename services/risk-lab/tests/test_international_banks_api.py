"""Les banques du stress test européen à travers l'API (EXT-172, EXT-173) : liste, fiche,
stress test et comparaison à l'EBA, droits."""

import pytest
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
    assert len(answer["sources"]) == 4
    row = answer["banks"][0]
    assert row["gap"] == pytest.approx(row["ourDepletion"] - row["ebaDepletion"])
    assert row["reason"]


def test_a_role_without_the_permission_is_refused(
    client: TestClient, token_factory: TokenFactory
) -> None:
    for route in ("international-banks", "supervisory-comparisons"):
        url = f"{API_PREFIX}/{route}"
        assert client.get(url, headers=bearer(token_factory, "market:read")).status_code == 403
        assert client.get(url).status_code == 401


def test_the_comparison_publishes_the_recalibration_judged_out_of_sample(
    client: TestClient, token_factory: TokenFactory
) -> None:
    answer = client.get(
        f"{API_PREFIX}/supervisory-comparisons", headers=bearer(token_factory, PERMISSION)
    ).json()

    recalibration = answer["recalibration"]
    schemes = {item["scheme"]: item for item in recalibration["schemes"]}
    assert set(schemes) == {"FIVE_FOLDS", "ONE_BANK", "ONE_COUNTRY", "HALF"}
    # La moitié de validation compte la moitié des banques ; les autres découpages, toutes
    assert schemes["HALF"]["after"]["count"] == len(answer["banks"]) // 2
    assert schemes["FIVE_FOLDS"]["before"]["rankCorrelation"] == answer["rankCorrelation"]
    assert all(weight["weight"] >= 0 for weight in recalibration["weights"])
    assert {item["kind"] for item in recalibration["ablations"]} == {
        "CHAIN_ONLY",
        "WITHOUT_EARNINGS",
        "EARNINGS_AND_CHAIN",
    }
    assert "résultat avant provisions" in recalibration["answer"]
    assert "banques tunisiennes" in recalibration["limit"]
    assert all(row["recalibratedDepletion"] is not None for row in answer["banks"])


def test_the_points_leave_exact_so_the_screen_rounds_only_once(
    client: TestClient, token_factory: TokenFactory
) -> None:
    # 19/11/2026 : l'écart moyen (0,946) partait arrondi à 0,95, que l'écran arrondissait à
    # « 1,0 », sous la phrase qui disait, juste, « 0,9 point en moyenne »
    answer = client.get(
        f"{API_PREFIX}/supervisory-comparisons", headers=bearer(token_factory, PERMISSION)
    ).json()

    recalibration = answer["recalibration"]
    main = next(item for item in recalibration["schemes"] if item["scheme"] == "FIVE_FOLDS")
    assert main["after"]["meanGap"] == pytest.approx(0.9458, abs=1e-4)
    assert "de 0,9 point en moyenne" in recalibration["answer"]
