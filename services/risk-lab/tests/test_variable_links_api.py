"""Les liens entre variables à travers l'API (EXT-166, EXT-167) : le graphe, la déduction, le
verrou, les scénarios hypothétiques complétés, les droits."""

from fastapi.testclient import TestClient

from app.core.config import API_PREFIX
from app.domain.stress_scenarios import ShockVariable
from app.services.scenario_service import built_in_scenarios
from floorlight_auth.testing import TokenFactory

LINKS = f"{API_PREFIX}/scenarios/links"
DERIVE = f"{API_PREFIX}/scenarios/derive"
SCENARIOS = f"{API_PREFIX}/scenarios"


def bearer(factory: TokenFactory, *permissions: str) -> dict[str, str]:
    token = factory.issue(roles=["ANALYST"], permissions=list(permissions), accountType="CLIENT")
    return {"Authorization": f"Bearer {token}"}


def test_the_graph_shows_every_estimated_link_with_its_source_and_quality(
    client: TestClient, token_factory: TokenFactory
) -> None:
    links = client.get(LINKS, headers=bearer(token_factory, "stress_test:run")).json()

    assert len(links) == 7
    retained = [(item["source"], item["target"]) for item in links if item["isRetained"]]
    assert retained == [
        ("TOURISM", "GDP_GROWTH"),
        ("GDP_GROWTH", "UNEMPLOYMENT"),
        ("INFLATION", "POLICY_RATE"),
    ]
    assert all(
        item["dataSource"] and item["reading"] and item["observations"] > 10 for item in links
    )


def test_a_tourism_fall_moves_growth_then_unemployment(
    client: TestClient, token_factory: TokenFactory
) -> None:
    body = {"horizon": 3, "shocks": [{"variable": "TOURISM", "values": [-40, -40, -20]}]}

    derived = client.post(DERIVE, json=body, headers=bearer(token_factory, "stress_test:run"))

    assert derived.status_code == 200
    result = derived.json()
    assert set(result["derivedVariables"]) == {"GDP_GROWTH", "UNEMPLOYMENT"}
    growth = next(item for item in result["shocks"] if item["variable"] == "GDP_GROWTH")
    # Variation du tourisme -40 la première année : la croissance perd environ 4,6 points
    assert growth["values"][0] < -4
    assert growth["values"][1] == 0


def test_a_locked_variable_keeps_the_authors_value(
    client: TestClient, token_factory: TokenFactory
) -> None:
    body = {
        "horizon": 2,
        "shocks": [
            {"variable": "TOURISM", "values": [-40, -40]},
            {"variable": "GDP_GROWTH", "values": [-1, -1]},
        ],
        "locked": ["GDP_GROWTH"],
    }

    result = client.post(DERIVE, json=body, headers=bearer(token_factory, "stress_test:run")).json()

    growth = next(item for item in result["shocks"] if item["variable"] == "GDP_GROWTH")
    assert growth["values"] == [-1, -1]
    assert result["derivedVariables"] == ["UNEMPLOYMENT"]


def test_an_out_of_bounds_shock_and_a_role_without_access_are_refused(
    client: TestClient, token_factory: TokenFactory
) -> None:
    headers = bearer(token_factory, "stress_test:run")
    too_long = {"horizon": 2, "shocks": [{"variable": "TOURISM", "values": [-40, -40, -40]}]}

    assert client.post(DERIVE, json=too_long, headers=headers).status_code == 400
    assert client.get(LINKS, headers=bearer(token_factory, "market:read")).status_code == 403
    assert client.get(LINKS).status_code == 401


def test_the_hypothetical_scenarios_say_which_variables_the_model_deduced() -> None:
    listed = {item.scenario.code: item for item in built_in_scenarios()}

    tourism = listed["TOURISM_CREDIT"]
    assert ShockVariable.GDP_GROWTH in tourism.derived
    assert tourism.derived <= set(tourism.scenario.shocks)
    # Un scénario publié tel quel ne déduit rien : ses chocs sont ceux de sa source
    assert listed["RECESSION"].derived == frozenset()
