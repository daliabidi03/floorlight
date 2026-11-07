"""Catalogue vu par un visiteur (ADR-029 D2, D3) sur une vraie base : sans jeton, mis en cache,
et jamais un cours de fournisseur tiers, même publié par le fil des prix."""

import json
from decimal import Decimal

from fastapi.testclient import TestClient
from redis import Redis

from app.domain.quote import DataSource, Quote, SessionStatistics
from app.services.quote_channels import latest_quote_key
from tests.integration.conftest import FIXED_NOW

PAGE = "/api/v1/market/public/instruments/page"
# KO : coté par Yahoo Finance (réservé) ; AETEC : action de la Bourse de Tunis, simulée
RESERVED = "KO"
DISPLAYABLE = "AETEC"
OFFICIAL_CURVE_BOND = "UST-2031"


def publish(redis: Redis, symbol: str, previous_close: str, price: str) -> None:
    quote = Quote(
        symbol=symbol,
        price=Decimal(price),
        session=SessionStatistics.opening(Decimal(previous_close), Decimal(price), 0),
        sequence=1,
        generated_at=FIXED_NOW,
        source=DataSource.SIMULATED,
    )
    redis.set(latest_quote_key(symbol), json.dumps(quote.to_message()))


def test_a_visitor_sees_the_quote_of_a_simulated_instrument_never_a_provider_one(
    api: TestClient, redis_client: Redis
) -> None:
    publish(redis_client, RESERVED, "60.00", "61.20")
    publish(redis_client, DISPLAYABLE, "10.00", "10.40")

    reserved = api.get(PAGE, params={"query": "coca", "assetClass": "EQUITY"})
    shown = api.get(PAGE, params={"query": DISPLAYABLE, "marketCode": "BVMT"})

    assert reserved.status_code == 200
    assert reserved.headers["cache-control"] == "public, max-age=15"
    coca = next(row for row in reserved.json()["items"] if row["instrument"]["symbol"] == RESERVED)
    assert coca["isQuoteReserved"] is True
    assert coca["quote"] is None
    assert reserved.json()["reservedReason"].startswith("Les conditions du fournisseur")
    row = next(row for row in shown.json()["items"] if row["instrument"]["symbol"] == DISPLAYABLE)
    assert row["isQuoteReserved"] is False
    assert (Decimal(row["quote"]["price"]), Decimal(row["quote"]["previousClose"])) == (
        Decimal("10.40"),
        Decimal("10.00"),
    )
    assert row["quote"]["source"] == "SIMULATED"


def test_a_public_sheet_hides_the_price_of_a_reserved_instrument(
    api: TestClient, redis_client: Redis
) -> None:
    publish(redis_client, RESERVED, "60.00", "61.20")

    sheet = api.get(f"/api/v1/market/public/instruments/{RESERVED}")
    simulated = api.get(f"/api/v1/market/public/instruments/{DISPLAYABLE}")

    assert sheet.status_code == 200
    body = sheet.json()
    assert (body["symbol"], body["isQuoteReserved"]) == (RESERVED, True)
    assert body["referencePrice"] is None
    assert body["quote"] is None
    assert body["reservedReason"]
    # Ce qui n'est pas un cours reste public : la société, sa place, ses liens officiels
    assert body["description"] and body["market"]["code"]
    assert simulated.json()["referencePrice"]["value"]
    assert simulated.json()["isQuoteReserved"] is False


def test_the_candles_of_a_reserved_instrument_are_refused_to_a_visitor(api: TestClient) -> None:
    reserved = api.get(f"/api/v1/market/public/instruments/{RESERVED}/candles")
    bond = api.get(
        f"/api/v1/market/public/instruments/{OFFICIAL_CURVE_BOND}/candles", params={"limit": 30}
    )
    unknown = api.get("/api/v1/market/public/instruments/NOPE/candles")

    assert (reserved.status_code, reserved.json()["code"]) == (403, "QUOTE_RESERVED")
    # Une obligation calculée sur la courbe officielle est affichable (l'historique d'une base de
    # test neuve peut être vide : seule la réponse compte ici)
    assert bond.status_code == 200
    assert bond.json()["symbol"] == OFFICIAL_CURVE_BOND
    assert unknown.status_code == 404


def test_public_headlines_can_be_filtered_by_instrument(api: TestClient) -> None:
    response = api.get("/api/v1/market/public/news", params={"symbol": RESERVED, "limit": 5})
    malformed = api.get("/api/v1/market/public/news", params={"symbol": "ko !"})

    assert response.status_code == 200
    assert response.headers["cache-control"] == "public, max-age=15"
    assert malformed.status_code == 400


def test_a_visitor_sorts_on_displayable_quotes_only(api: TestClient, redis_client: Redis) -> None:
    """Le plus haut cours est réservé : le tri d'un visiteur ne doit pas le trahir (EXT-22)."""
    publish(redis_client, RESERVED, "60.00", "9000000.00")
    publish(redis_client, DISPLAYABLE, "10.00", "10.40")

    page = api.get(PAGE, params={"sort": "LAST_PRICE", "order": "DESC", "size": 200})

    assert page.status_code == 200
    symbols = [row["instrument"]["symbol"] for row in page.json()["items"]]
    assert symbols[0] != RESERVED
    assert DISPLAYABLE in symbols
