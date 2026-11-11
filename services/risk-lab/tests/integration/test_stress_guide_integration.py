"""Le guide du stress testing sur une vraie base (EXT-69) : chaque question a sa réponse."""

from collections.abc import Callable

from fastapi.testclient import TestClient

Authorization = Callable[..., dict[str, str]]
GUIDE = "/api/v1/risk-lab/stress-guide"


def test_the_guide_answers_every_question_with_its_sources(
    api: TestClient, authorization: Authorization
) -> None:
    response = api.get(GUIDE, headers=authorization())
    guide = response.json()

    assert response.status_code == 200
    # Les vraies années (EXT-70)
    assert guide["baseYear"] == 2024
    assert guide["years"] == [2025, 2026, 2027]
    # Une espace insécable avant « ? », comme le veut la typographie française
    assert guide["purpose"][0]["question"] == "Pourquoi un stress test\u00a0?"
    assert len(guide["chain"]) == 4
    # Chaque indicateur : définition, raison, seuils en vigueur, valeurs de départ
    assert len(guide["indicators"]) == 7
    solvency = next(item for item in guide["indicators"] if item["code"] == "SOLVENCY_RATIO")
    assert solvency["red"] == 0.10
    assert solvency["basis"] == "REGULATORY"
    assert solvency["conventionalValue"] > solvency["red"]
    npl = next(item for item in guide["indicators"] if item["code"] == "NPL_RATIO")
    assert npl["islamicLabel"] == "Financements non performants"
    # « Hausse des taux » : quelles variables, et d'où viennent ses valeurs
    rates = next(item for item in guide["scenarios"] if item["code"] == "RATE_SHOCK")
    assert [shock["variable"] for shock in rates["shocks"]] == ["POLICY_RATE"]
    assert "Réserve fédérale" in rates["rationale"]
    policy_rate = next(item for item in guide["variables"] if item["variable"] == "POLICY_RATE")
    assert "Pertes de crédit" not in policy_rate["channels"]
    # Les banques, avec les sites officiels des banques réelles qu'un groupe réunit
    islamic = next(item for item in guide["banks"] if item["code"] == "ISLAMIC-SECTOR")
    assert [member["name"] for member in islamic["members"]] == [
        "Banque Zitouna",
        "Al Baraka Bank Tunisia",
        "Wifak International Bank",
    ]
    assert all(source["url"].startswith("https://") for source in guide["sources"])
    # Les modèles : leur base et leur test ; la sensibilité au taux est fixée à zéro
    assert any("FDIC" in item["answer"] for item in guide["models"])
    assert guide["sensitivity"]["policyRate"] == 0
    assert guide["sensitivity"]["unemployment"] > 0


def test_the_guide_follows_the_thresholds_in_force(
    api: TestClient, authorization: Authorization
) -> None:
    changed = api.put(
        "/api/v1/risk-lab/admin/stress-thresholds/SOLVENCY_RATIO",
        json={"orange": 0.14, "red": 0.11},
        headers=authorization("stress_scenario:manage"),
    )
    guide = api.get(GUIDE, headers=authorization()).json()
    solvency = next(item for item in guide["indicators"] if item["code"] == "SOLVENCY_RATIO")

    assert changed.status_code == 200
    assert solvency["orange"] == 0.14
    assert solvency["red"] == 0.11
