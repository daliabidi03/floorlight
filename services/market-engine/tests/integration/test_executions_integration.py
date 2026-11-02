"""Modèle d'exécution sur une vraie base (TRD-02, ADM-06, ADR-002 D7) : simulation pour core-api,
paramètres réglés par l'administrateur, versionnés et audités."""

from collections.abc import Iterator
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from app.core.config import Settings
from app.main import create_app
from floorlight_auth import get_access_token_verifier
from floorlight_auth.testing import TokenFactory
from tests.integration.conftest import FIXED_NOW

SERVICE_TOKEN = "jeton-de-service-des-tests"  # noqa: S105 : jeton jetable des tests
SIMULATE = "/internal/v1/executions/simulate"
PARAMETERS = "/api/v1/market/execution-parameters"
INTERNAL = {"Authorization": f"Bearer {SERVICE_TOKEN}"}


@pytest.fixture
def engine_api(service_settings: Settings, token_factory: TokenFactory) -> Iterator[TestClient]:
    """Mardi 27/10/2026 14:00 UTC : New York et Paris sont ouverts, Tokyo est fermé."""
    settings = service_settings.model_copy(update={"internal_api_token": SERVICE_TOKEN})
    app = create_app(settings)
    app.dependency_overrides[get_access_token_verifier] = token_factory.verifier
    app.state.clock = lambda: FIXED_NOW
    with TestClient(app) as client:
        yield client


@pytest.fixture(autouse=True)
def original_parameters(database_engine: Engine) -> Iterator[None]:
    """Chaque test laisse les paramètres d'origine, sans action d'audit en attente."""
    with database_engine.connect() as connection:
        rows = connection.execute(text("SELECT * FROM execution_parameters")).mappings().all()
    yield
    with database_engine.begin() as connection:
        for row in rows:
            connection.execute(
                text(
                    """
                    UPDATE execution_parameters
                    SET spread_bps = :spread_bps, commission_bps = :commission_bps,
                        impact_coefficient = :impact_coefficient,
                        max_participation = :max_participation,
                        default_annual_volatility = :default_annual_volatility,
                        default_daily_volume = :default_daily_volume, version = :version
                    WHERE asset_class = :asset_class
                    """
                ),
                dict(row),
            )
        connection.execute(text("DELETE FROM audit_outbox"))


@pytest.fixture
def admin(token_factory: TokenFactory) -> dict[str, str]:
    token = token_factory.issue(
        roles=["ADMIN"], permissions=["simulation_settings:manage"], accountType="COLLABORATOR"
    )
    return {"Authorization": f"Bearer {token}", "X-Correlation-Id": "execution-test-1"}


def simulate(api: TestClient, **order: Any) -> Any:
    body = {"side": "BUY", "orderType": "MARKET", "quantity": "400", **order}
    response = api.post(SIMULATE, json=body, headers=INTERNAL)
    return response


class TestSimulation:
    def test_a_market_buy_on_an_open_market_is_filled_with_its_costs(
        self, engine_api: TestClient
    ) -> None:
        # Apple : volatilité 0,24, 40 971 417 titres par jour ; ask 250,0625, impact 0,000 023 6
        response = simulate(engine_api, symbol="AAPL", price="250.00")

        assert response.status_code == 200
        body = response.json()
        assert body["status"] == "FILLED"
        assert body["fill"] == {
            "quantity": "400",
            "price": "250.07",
            "notional": "100028.00000000",
            "commission": "100.02800000",
            "spreadCost": "25.00000000",
            "impactCost": "3.00000000",
        }
        assert body["modelVersion"] == "1.0.0"
        assert body["parametersVersion"] == 1
        assert body["inputs"]["annualVolatility"] == "0.24"
        assert body["inputs"]["averageDailyVolume"] == "40971417"
        assert body["inputs"]["isSessionOpen"] is True
        # Mardi 27/10/2026, Nasdaq : clôture à 16:00 à New York (heure d'été), 20:00 UTC
        assert body["sessionClosesAt"] == "2026-10-27T20:00:00Z"

    def test_a_replayed_order_is_judged_at_its_past_instant_with_real_hours(
        self, engine_api: TestClient
    ) -> None:
        # Clients de démonstration (ADR-017) : lundi 03/08/2026 15:00 UTC, Nasdaq en séance
        open_then = simulate(engine_api, symbol="AAPL", price="250.00", at="2026-08-03T15:00:00Z")
        assert open_then.json()["status"] == "FILLED"
        assert open_then.json()["sessionClosesAt"] == "2026-08-03T20:00:00Z"
        # Samedi 01/08/2026 : place fermée à cet instant, même si elle est ouverte maintenant
        weekend = simulate(engine_api, symbol="AAPL", price="250.00", at="2026-08-01T15:00:00Z")
        assert weekend.json()["status"] == "WAITING"
        assert weekend.json()["waitReason"] == "MARKET_CLOSED"

    def test_a_replayed_order_cannot_be_dated_in_the_future(self, engine_api: TestClient) -> None:
        response = simulate(engine_api, symbol="AAPL", price="250.00", at="2026-10-28T15:00:00Z")

        assert response.status_code == 422
        assert response.json()["code"] == "EXECUTION_IN_FUTURE"

    def test_an_order_on_a_closed_market_waits_for_the_opening(
        self, engine_api: TestClient
    ) -> None:
        response = simulate(engine_api, symbol="7203", quantity="10", price="2900")

        assert response.json()["status"] == "WAITING"
        assert response.json()["waitReason"] == "MARKET_CLOSED"
        assert response.json()["fill"] is None
        # Tokyo fermé : l'ordre « jour » vaut pour la séance de mercredi, close à 15:30 (06:30 UTC)
        assert response.json()["sessionClosesAt"] == "2026-10-28T06:30:00Z"

    def test_a_currency_pair_without_published_volume_takes_its_class_volume(
        self, engine_api: TestClient
    ) -> None:
        response = simulate(
            engine_api, symbol="EURUSD", side="SELL", quantity="10000", price="1.11300"
        )

        body = response.json()
        assert body["inputs"]["averageDailyVolume"] == "1000000000"
        assert body["fill"]["commission"] == "0.00000000"

    def test_a_limit_out_of_reach_waits(self, engine_api: TestClient) -> None:
        response = simulate(
            engine_api, symbol="AAPL", orderType="LIMIT", limitPrice="249.00", price="250.00"
        )

        assert response.json()["waitReason"] == "LIMIT_NOT_REACHED"

    def test_an_index_cannot_be_bought(self, engine_api: TestClient) -> None:
        response = simulate(engine_api, symbol="SPX", price="7700")

        assert response.status_code == 422
        assert response.json()["code"] == "INSTRUMENT_NOT_TRADABLE"

    def test_an_unknown_instrument_is_not_found(self, engine_api: TestClient) -> None:
        assert simulate(engine_api, symbol="ZZZ", price="10").status_code == 404

    def test_an_incomplete_order_is_refused(self, engine_api: TestClient) -> None:
        response = simulate(engine_api, symbol="AAPL", orderType="STOP", price="250.00")

        assert response.status_code == 422
        assert response.json()["code"] == "INVALID_ORDER"


class TestParameters:
    def test_the_administrator_reads_the_costs_of_each_asset_class(
        self, engine_api: TestClient, admin: dict[str, str]
    ) -> None:
        body = engine_api.get(PARAMETERS, headers=admin).json()

        assert body["modelVersion"] == "1.0.0"
        assert [item["assetClass"] for item in body["assetClasses"]] == [
            "EQUITY",
            "BOND",
            "COMMODITY",
            "FOREX",
        ]
        equity = body["assetClasses"][0]
        assert equity["spreadBps"] == "5"
        assert equity["commissionBps"] == "10"
        assert equity["maxParticipation"] == "0.05"
        assert equity["defaultDailyVolume"] == "1000000"
        # Les valeurs par défaut du modèle d'exécution, rétablies par « Réinitialiser »
        assert equity["defaults"] == {
            "spreadBps": "5",
            "commissionBps": "10",
            "impactCoefficient": "0.5",
            "maxParticipation": "0.05",
            "defaultAnnualVolatility": "0.25",
            "defaultDailyVolume": "1000000",
        }
        assert body["assetClasses"][3]["defaults"]["spreadBps"] == "2"

    def test_a_change_is_versioned_audited_and_used_by_the_next_execution(
        self, engine_api: TestClient, admin: dict[str, str], database_engine: Engine
    ) -> None:
        equity = engine_api.get(PARAMETERS, headers=admin).json()["assetClasses"][0]
        update = {
            key: equity[key]
            for key in (
                "spreadBps",
                "commissionBps",
                "impactCoefficient",
                "maxParticipation",
                "defaultAnnualVolatility",
                "defaultDailyVolume",
            )
        }

        response = engine_api.put(
            f"{PARAMETERS}/EQUITY",
            json={**update, "spreadBps": "20", "version": equity["version"]},
            headers=admin,
        )

        assert response.status_code == 200
        assert response.json()["version"] == equity["version"] + 1
        # 20 points de base : ask 250,25 ; frais inchangés
        execution = simulate(engine_api, symbol="AAPL", price="250.00").json()
        assert execution["parametersVersion"] == equity["version"] + 1
        assert execution["fill"]["spreadCost"] == "100.00000000"
        with database_engine.connect() as connection:
            audited = connection.execute(
                text("SELECT action, target_id, details FROM audit_outbox")
            ).one()
        assert audited.action == "EXECUTION_PARAMETERS_CHANGED"
        assert audited.target_id == "EQUITY"
        assert audited.details == {"spreadBps": "5 → 20"}

    def test_a_stale_version_is_refused(
        self, engine_api: TestClient, admin: dict[str, str]
    ) -> None:
        response = engine_api.put(
            f"{PARAMETERS}/FOREX",
            json={
                "spreadBps": "3",
                "commissionBps": "0",
                "impactCoefficient": "0.3",
                "maxParticipation": "0.05",
                "defaultAnnualVolatility": "0.08",
                "defaultDailyVolume": "1000000000",
                "version": 99,
            },
            headers=admin,
        )

        assert response.status_code == 409

    def test_a_value_out_of_its_bounds_is_refused(
        self, engine_api: TestClient, admin: dict[str, str]
    ) -> None:
        response = engine_api.put(
            f"{PARAMETERS}/BOND",
            json={
                "spreadBps": "600",
                "commissionBps": "5",
                "impactCoefficient": "0.5",
                "maxParticipation": "0",
                "defaultAnnualVolatility": "0.06",
                "defaultDailyVolume": "100000",
                "version": 1,
            },
            headers=admin,
        )

        assert response.status_code == 400

    def test_a_trader_cannot_change_the_costs(
        self, engine_api: TestClient, token_factory: TokenFactory
    ) -> None:
        token = token_factory.issue(
            roles=["TRADER"], permissions=["market:read"], accountType="CLIENT"
        )

        response = engine_api.get(PARAMETERS, headers={"Authorization": f"Bearer {token}"})

        assert response.status_code == 403
