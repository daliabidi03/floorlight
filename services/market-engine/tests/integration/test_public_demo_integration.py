"""Démonstrations publiques de la page d'accueil (ADR-015) sur une vraie base : sans jeton, mêmes
modèles que la plateforme (GBM du moteur, modèle d'exécution unique), entrées bornées."""

import math
import re
from decimal import Decimal

import httpx2
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from app.api.public_cache import REFERENCE_MAX_AGE_SECONDS
from app.services.platform_pulse import PlatformPulseReader
from app.services.public_response_cache import PublicResponseCache

PRICE_PATH = "/api/v1/market/public/demo/price-path"
EXECUTION = "/api/v1/market/public/demo/execution"
PULSE = "/api/v1/market/public/pulse"
SOURCES = "/api/v1/market/public/sources"


def test_the_price_path_uses_the_drift_and_volatility_of_the_reference_model(
    api: TestClient,
) -> None:
    response = api.get(PRICE_PATH, params={"steps": 30, "seed": 0})

    assert response.status_code == 200
    body = response.json()
    assert (body["model"], body["referenceSymbol"], body["stepDays"]) == ("GBM", "KO", 1)
    assert (body["drift"], body["volatility"]) == (0.06, 0.19)
    prices = body["prices"]
    assert len(prices) == 31
    assert prices[0] == 100.0
    # Premier pas, à la main : graine 0, premier tirage Z = 0,12573022 ; dt = 1/252
    # 100 · exp((0,06 - 0,19²/2)/252 + 0,19 · √(1/252) · 0,12573022) = 100 · exp(0,00167132)
    assert math.isclose(prices[1], 100.1673, abs_tol=1e-4)
    # Même graine, même trajectoire : la démonstration est reproductible
    assert api.get(PRICE_PATH, params={"steps": 30, "seed": 0}).json()["prices"] == prices


def test_the_price_path_is_bounded(api: TestClient) -> None:
    for params in ({"steps": 9}, {"steps": 501}, {"seed": -1}):
        response = api.get(PRICE_PATH, params=params)
        assert (response.status_code, response.json()["code"]) == (400, "VALIDATION_FAILED")


def test_a_demo_purchase_goes_through_the_single_execution_model(api: TestClient) -> None:
    order = {"quantity": "100", "price": "100", "cash": "100000"}
    response = api.post(EXECUTION, json=order)

    assert response.status_code == 200
    body = response.json()
    # À la main, paramètres des actions (fourchette 5 pb, frais 10 pb, k = 0,5) et volume de KO :
    # bid et ask = 100 · (1 -/+ 0,00025) = 99,975 et 100,025 (F-TRD-04)
    # impact = 0,5 · 0,19/√252 · √(100/16 772 377) ≈ 0,0015 % (F-TRD-05)
    # 100,025 · (1 + 0,0000146) = 100,02646, arrondi au centime supérieur à l'achat : 100,03
    assert (body["side"], body["status"]) == ("BUY", "FILLED")
    assert (Decimal(body["bid"]), Decimal(body["ask"])) == (Decimal("99.975"), Decimal("100.025"))
    assert Decimal(body["executedPrice"]) == Decimal("100.03")
    assert Decimal(body["notional"]) == Decimal("10003")
    assert Decimal(body["spreadCost"]) == Decimal("2.5")
    assert Decimal(body["impactCost"]) == Decimal("0.5")
    # Frais : 10 003 · 10 pb = 10,003 (F-TRD-06) ; débit 10 013,003
    assert Decimal(body["commission"]) == Decimal("10.003")
    assert Decimal(body["totalCost"]) == Decimal("10013.003")
    assert (Decimal(body["spreadBps"]), Decimal(body["commissionBps"])) == (Decimal(5), Decimal(10))


def test_the_demo_portfolio_is_kept_like_a_real_one(api: TestClient) -> None:
    order = {"quantity": "100", "price": "100", "cash": "100000"}

    portfolio = api.post(EXECUTION, json=order).json()["portfolio"]

    # Base de coût au centime : 10 013,003 → 10 013,00 (F-TRD-03, F-TRD-09)
    # Liquidités 100 000 - 10 013,00 = 89 987,00 ; valeur 100 · 100 = 10 000,00
    # P&L latent dès l'achat : 10 000,00 - 10 013,00 = -13,00, le coût de l'ordre (F-TRD-11)
    assert {key: Decimal(value) for key, value in portfolio.items()} == {
        "cashBefore": Decimal("100000"),
        "cashAfter": Decimal("89987"),
        "quantity": Decimal(100),
        "costBasis": Decimal("10013"),
        "positionValue": Decimal("10000"),
        "unrealizedPnl": Decimal(-13),
    }


def test_a_demo_order_is_validated(api: TestClient) -> None:
    valid = {"quantity": "100", "price": "100", "cash": "100000"}
    for wrong in (
        {"quantity": "0"},
        {"price": "-1"},
        {"quantity": "1000001"},
        {"cash": "0"},
    ):
        response = api.post(EXECUTION, json=valid | wrong)
        assert (response.status_code, response.json()["code"]) == (400, "VALIDATION_FAILED"), wrong


def test_the_pulse_says_what_prometheus_measures(api: TestClient, integration_app: FastAPI) -> None:
    def answer(request: httpx2.Request) -> httpx2.Response:
        value = "1" if request.url.params["query"].startswith("up") else "12.5"
        metric = {"job": "gateway"} if value == "1" else {}
        result = [{"metric": metric, "value": [0, value]}]
        return httpx2.Response(200, json={"data": {"result": result}})

    client = httpx2.Client(transport=httpx2.MockTransport(answer))
    integration_app.state.platform_pulse = PlatformPulseReader(client, "http://prometheus:9090")

    body = api.get(PULSE).json()

    assert body["quotesPerSecond"] == 12.5
    assert body["quoteDeliveryP95Ms"] == 12500.0
    assert body["services"] == [{"name": "gateway", "isUp": True}]
    assert body["source"] == "Prometheus"


def test_every_source_says_what_it_provides_how_often_and_its_licence(api: TestClient) -> None:
    response = api.get(SOURCES)

    assert response.status_code == 200
    assert response.headers["cache-control"] == "public, max-age=300"
    sources = {source["code"]: source for source in response.json()}
    # Toutes les sources, pour la page « Sources et méthodologie » (ADR-029 D4)
    # 44 depuis le registre des places (ISO 10383, WFE, exchange_calendars ; ADR-043)
    assert len(sources) == 44
    assert {
        "YAHOO_FINANCE",
        "REAL_DELAYED",
        "BBC_RSS",
        "SIMULATED",
        "US_TREASURY",
    } <= sources.keys()
    assert sum(source["isOfficial"] for source in sources.values()) == 22
    # Chacune dit ce qu'elle fournit, sa fréquence et son retard : aucune ligne vide
    assert all(source["provides"] and source["cadence"] for source in sources.values())
    assert "Domaine public" in sources["US_TREASURY"]["licence"]
    assert "18:00" in sources["US_TREASURY"]["cadence"]
    assert sources["BBC_RSS"]["kind"] == "RSS"


def test_no_source_text_shows_an_internal_project_identifier(api: TestClient) -> None:
    # Textes affichés sous les graphiques : ni ADR, ni formule, ni commande, ni nom de fichier
    internal = re.compile(r"ADR-\d|F-[A-Z]{2,4}-\d|task |data:download|termes\.pdf|versionn")

    shown = [
        (source["code"], field, source[field])
        for source in api.get(SOURCES).json()
        for field in ("name", "provides", "cadence", "licence")
        if internal.search(source[field] or "")
    ]

    assert shown == []


class SteppedClock:
    """L'horloge du cache des lectures publiques, avancée à la main."""

    def __init__(self) -> None:
        self.now = 0.0

    def __call__(self) -> float:
        return self.now


def test_a_public_read_is_shared_by_every_visitor_for_its_duration(
    api: TestClient, integration_app: FastAPI, database_engine: Engine
) -> None:
    # ADR-029 D2 : la même réponse pour tous pendant sa durée, sans relire la base. ADR-068 : à
    # l'expiration, la dernière valeur est encore servie, et recalculée en arrière-plan (ici tout de
    # suite, pour que le test soit déterministe) ; la lecture suivante a la nouvelle
    clock = SteppedClock()
    integration_app.state.public_responses = PublicResponseCache(
        clock, run_in_background=lambda refresh: refresh()
    )
    first = api.get(SOURCES).json()
    renamed = "U.S. Department of the Treasury (renommée par le test)"
    with database_engine.begin() as connection:
        original = connection.execute(
            text("SELECT name FROM data_sources WHERE code = 'US_TREASURY'")
        ).scalar_one()
        connection.execute(
            text("UPDATE data_sources SET name = :name WHERE code = 'US_TREASURY'"),
            {"name": renamed},
        )
    try:
        assert api.get(SOURCES).json() == first
        clock.now += REFERENCE_MAX_AGE_SECONDS
        assert api.get(SOURCES).json() == first
        names = {source["code"]: source["name"] for source in api.get(SOURCES).json()}
        assert names["US_TREASURY"] == renamed
    finally:
        with database_engine.begin() as connection:
            connection.execute(
                text("UPDATE data_sources SET name = :name WHERE code = 'US_TREASURY'"),
                {"name": original},
            )
