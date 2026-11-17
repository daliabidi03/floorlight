"""Le parcours guidé de l'actuariat, chiffré sur les vraies données (EXT-142)."""

from decimal import Decimal

from fastapi.testclient import TestClient

from app.domain.pricing import commercial_premium
from app.services.actuarial_path import actuarial_path


def test_the_path_goes_from_the_data_to_the_ruin() -> None:
    titles = [step.title for step in actuarial_path()]

    assert titles == [
        "Les données",
        "Le modèle",
        "La prime",
        "Les marges",
        "Les provisions",
        "La ruine",
    ]
    assert all(step.formula and step.example and step.source for step in actuarial_path())


def test_the_numbers_are_those_of_the_module() -> None:
    steps = {step.title: step.example for step in actuarial_path()}

    # ADR-038 : prime pure de 149 EUR ; Mack (1993) : provision de 52 135 sur RAA
    assert "148,93" in steps["Le modèle"]
    assert f"52{chr(0x202F)}135" in steps["Les provisions"]
    # Prime commerciale = 148,93 / 0,75 = 198,57
    assert commercial_premium(Decimal("148.93"), Decimal("0.20"), Decimal("0.05")) == Decimal(
        "198.57"
    )
    assert "198,57" in steps["La prime"]


def test_the_route_needs_the_actuarial_permission(client: TestClient) -> None:
    assert client.get("/api/v1/risk-lab/actuarial/guided-path").status_code == 401
