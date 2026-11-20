"""Le panel de banques à travers l'API : lecture, sources, droits."""

import pytest
from fastapi.testclient import TestClient

from app.core.config import API_PREFIX
from floorlight_auth.testing import TokenFactory

ROUTE = f"{API_PREFIX}/banks"
PERMISSION = "stress_test:run"


def bearer(factory: TokenFactory, *permissions: str) -> dict[str, str]:
    token = factory.issue(roles=["ANALYST"], permissions=list(permissions), accountType="CLIENT")
    return {"Authorization": f"Bearer {token}"}


def test_the_panel_has_the_bct_groups_twelve_published_banks_and_no_fictive_one(
    client: TestClient, token_factory: TokenFactory
) -> None:
    banks = client.get(ROUTE, headers=bearer(token_factory, PERMISSION)).json()

    origins = [bank["origin"] for bank in banks]
    # Le groupe islamique de la BCT, les onze banques cotées stressées (EXT-171) et la Banque
    # Zitouna, hors cote, sur ses états financiers publiés au CMF (EXT-185)
    assert origins.count("REPORTED") == 13
    assert origins.count("COMPUTED") == 1
    # Plus aucune banque fictive à lancer (EXT-181) : elles ne se relisent que dans l'historique
    assert origins.count("SYNTHETIC") == 0
    assert len(banks[0]["indicators"]) == 7


def test_a_word_changes_with_the_type_of_bank(
    client: TestClient, token_factory: TokenFactory
) -> None:
    headers = bearer(token_factory, PERMISSION)
    islamic = client.get(f"{ROUTE}/ISLAMIC-SECTOR", headers=headers).json()
    conventional = client.get(f"{ROUTE}/CONVENTIONAL-SECTOR", headers=headers).json()

    label = {item["code"]: item["label"] for item in islamic["indicators"]}
    other = {item["code"]: item["label"] for item in conventional["indicators"]}
    assert label["NPL_RATIO"] == "Financements non performants"
    assert other["NPL_RATIO"] == "Créances classées"
    assert label["NET_MARGIN"] == "Marge nette de financement"


def test_a_real_profile_cites_its_table_and_its_page(
    client: TestClient, token_factory: TokenFactory
) -> None:
    detail = client.get(f"{ROUTE}/ISLAMIC-SECTOR", headers=bearer(token_factory, PERMISSION)).json()

    solvency = next(
        item
        for item in detail["reported"]
        if item["label"] == "Ratio de solvabilité" and item["year"] == 2024
    )
    assert (solvency["value"], solvency["table"], solvency["page"]) == (13.4, "Tableau 39", 59)
    assert detail["source"]["url"].endswith("sup_bc_fr_2024.pdf")
    assert any("Actifs liquides" in item for item in detail["assumptions"])


def test_a_synthetic_bank_says_it_is_fictional(
    client: TestClient, token_factory: TokenFactory
) -> None:
    detail = client.get(f"{ROUTE}/ISLAMIC-A", headers=bearer(token_factory, PERMISSION)).json()

    assert detail["origin"] == "SYNTHETIC"
    assert detail["reported"] == []
    assert "fictive" in detail["assumptions"][0]


def test_an_unknown_bank_is_refused(client: TestClient, token_factory: TokenFactory) -> None:
    response = client.get(f"{ROUTE}/INCONNUE", headers=bearer(token_factory, PERMISSION))

    assert (response.status_code, response.json()["code"]) == (404, "BANK_NOT_FOUND")


def test_the_service_checks_the_permission(client: TestClient, token_factory: TokenFactory) -> None:
    assert client.get(ROUTE, headers=bearer(token_factory, "market:read")).status_code == 403


def test_a_listed_bank_gives_each_line_with_its_page_or_its_estimate(
    client: TestClient, token_factory: TokenFactory
) -> None:
    detail = client.get(f"{ROUTE}/TN-BNA", headers=bearer(token_factory, PERMISSION)).json()

    assert detail["isListed"] is True
    assert detail["fullName"] == "Banque Nationale Agricole"
    assert detail["source"]["url"].endswith("bna_efd311224.pdf")
    assert detail["source"]["retrieved"] == "2026-11-18"
    lines = {line["label"]: line for line in detail["figures"]}
    # Total des actifs : 22 459 080 mD, page 1 des états financiers
    assert lines["Total des actifs"]["value"] == 22459.08
    assert lines["Total des actifs"]["origin"] == "REPORTED"
    assert lines["Total des actifs"]["pages"] == [1]
    # Ratio de solvabilité publié (23,88 %, p. 18) : actifs pondérés calculés, pas estimés
    assert lines["Actifs pondérés par les risques"]["origin"] == "COMPUTED"
    assert detail["reported"] == []


def test_an_estimate_is_said_with_its_method(
    client: TestClient, token_factory: TokenFactory
) -> None:
    detail = client.get(f"{ROUTE}/TN-STB", headers=bearer(token_factory, PERMISSION)).json()

    estimated = [line for line in detail["figures"] if line["origin"] == "ESTIMATED"]
    assert {line["label"] for line in estimated} >= {"Créances classées"}
    assert all(line["method"] and line["pages"] == [] for line in estimated)
    assert detail["assumptions"]


def test_a_listed_bank_left_out_of_the_stress_test_says_why_with_its_page(
    client: TestClient, token_factory: TokenFactory
) -> None:
    untested = client.get(
        f"{API_PREFIX}/untested-banks", headers=bearer(token_factory, PERMISSION)
    ).json()

    bte = next(item for item in untested if item["code"] == "TN-BTE")
    ratio = next(item for item in bte["figures"] if item["label"] == "Ratio de solvabilité")
    assert (ratio["value"], ratio["pages"], ratio["origin"]) == (-0.29, [43], "REPORTED")
    assert bte["source"]["url"].endswith("bte_efd311224.pdf")
    assert "solvable" in bte["reason"]


def test_the_untested_banks_need_the_stress_test_permission(
    client: TestClient, token_factory: TokenFactory
) -> None:
    answer = client.get(f"{API_PREFIX}/untested-banks", headers=bearer(token_factory))
    assert answer.status_code == 403


def test_each_bank_says_who_publishes_it_and_whether_its_solvency_is_published(
    client: TestClient, token_factory: TokenFactory
) -> None:
    headers = bearer(token_factory, PERMISSION)
    banks = {bank["code"]: bank for bank in client.get(ROUTE, headers=headers).json()}
    european = client.get("/api/v1/risk-lab/international-banks", headers=headers).json()

    # EXT-182 : la BIAT publie sa solvabilité (rapport annuel) ; l'ATB non, elle est estimée
    assert (banks["TN-BIAT"]["authority"], banks["TN-BIAT"]["solvencyOrigin"]) == (
        "CMF",
        "REPORTED",
    )
    assert banks["TN-ATB"]["solvencyOrigin"] == "ESTIMATED"
    assert banks["TN-BIAT"]["sourceUrl"].startswith("https://www.cmf.tn/")
    assert (banks["ISLAMIC-SECTOR"]["authority"], banks["ISLAMIC-SECTOR"]["solvencyOrigin"]) == (
        "BCT",
        "REPORTED",
    )
    assert banks["CONVENTIONAL-SECTOR"]["solvencyOrigin"] == "COMPUTED"
    assert {bank["authority"] for bank in european} == {"EBA"}


def test_banque_zitouna_is_a_real_islamic_bank_published_but_not_quoted(
    client: TestClient, token_factory: TokenFactory
) -> None:
    detail = client.get(f"{ROUTE}/TN-ZITOUNA", headers=bearer(token_factory, PERMISSION)).json()

    assert (detail["bankType"], detail["isListed"], detail["authority"]) == (
        "ISLAMIC",
        False,
        "CMF",
    )
    solvency = next(item for item in detail["indicators"] if item["code"] == "SOLVENCY_RATIO")
    # 12,12 % publié dans son rapport annuel 2024 (p. 42 du PDF)
    assert solvency["value"] == pytest.approx(0.1212, abs=1e-4)
    assert detail["solvencyOrigin"] == "REPORTED"
    participatory = next(
        item for item in detail["figures"] if item["label"] == "Dépôts participatifs"
    )
    assert (participatory["value"], participatory["pages"]) == (pytest.approx(416.447), [28])


def test_the_islamic_comparables_give_each_figure_with_its_page(
    client: TestClient, token_factory: TokenFactory
) -> None:
    comparables = client.get(
        "/api/v1/risk-lab/islamic-comparables", headers=bearer(token_factory, PERMISSION)
    ).json()

    assert [item["code"] for item in comparables] == ["TN-WIFAK", "TN-ZITOUNA", "AE-DIB"]
    dib = comparables[2]
    assert (dib["isStressed"], dib["currency"], dib["country"]) == (False, "AED", "AE")
    figures = {item["code"]: item for item in dib["figures"]}
    # Tableau de la situation financière (p. 7) et note 48 sur le capital (p. 95)
    assert (figures["TOTAL_ASSETS"]["value"], figures["TOTAL_ASSETS"]["page"]) == (
        pytest.approx(344_686.818),
        7,
    )
    assert (figures["SOLVENCY_RATIO"]["value"], figures["SOLVENCY_RATIO"]["page"]) == (18.3, 95)
    # 8 165,038 / 52 852,879 = 15,45 %, calculé à la main
    assert dib["returnOnEquity"] == pytest.approx(0.1545, abs=1e-4)
    assert all(item["page"] is not None for item in dib["figures"])
    zitouna = comparables[1]
    assert zitouna["isStressed"] is True
    assert {item["code"]: item["page"] for item in zitouna["figures"]}["SOLVENCY_RATIO"] == 42


def test_the_islamic_comparables_need_the_stress_permission(
    client: TestClient, token_factory: TokenFactory
) -> None:
    response = client.get(
        "/api/v1/risk-lab/islamic-comparables", headers=bearer(token_factory, "market:read")
    )

    assert response.status_code == 403
