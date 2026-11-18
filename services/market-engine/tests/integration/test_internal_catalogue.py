"""Catalogue interne lu par core-api (ADR-012 D6), avec le jeton de service."""

from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app
from tests.integration.catalogue_facts import CATALOGUE_SIZE

SERVICE_TOKEN = "jeton-de-service-des-tests"  # noqa: S105 : jeton jetable des tests


@pytest.fixture
def internal_api(service_settings: Settings) -> Iterator[TestClient]:
    settings = service_settings.model_copy(update={"internal_api_token": SERVICE_TOKEN})
    with TestClient(create_app(settings)) as client:
        yield client


def test_core_api_reads_every_active_instrument_with_its_trading_terms(
    internal_api: TestClient,
) -> None:
    response = internal_api.get(
        "/internal/v1/instruments", headers={"Authorization": f"Bearer {SERVICE_TOKEN}"}
    )

    assert response.status_code == 200
    instruments = {item["symbol"]: item for item in response.json()}
    assert len(instruments) == CATALOGUE_SIZE
    assert instruments["AIR"] == {
        "symbol": "AIR",
        "name": "Airbus",
        "assetClass": "EQUITY",
        "marketCode": "EURONEXT_PARIS",
        "currency": "EUR",
        "tickSize": "0.01",
        "lotSize": "1",
        "isTradable": True,
        "quoteProvider": "YAHOO_FINANCE",
        # L'ISIN publié par Wikidata, repris dans l'export détaillé de l'historique (EXT-147)
        "isin": "NL0000235190",
    }
    assert instruments["SPX"]["isTradable"] is False
    assert instruments["SPX"]["isin"] is None
    assert instruments["USDTND"]["quoteProvider"] == "BCT"
