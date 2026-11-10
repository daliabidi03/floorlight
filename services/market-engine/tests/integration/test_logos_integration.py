"""Logos des instruments sur une vraie base (EXT-65) : image publique, crédit sur la fiche."""

import io
from collections.abc import Callable
from datetime import UTC, datetime

from fastapi.testclient import TestClient
from PIL import Image
from sqlalchemy import Engine

from app.domain.instrument_logo import LogoKind
from app.services.instrument_logo_repository import InstrumentLogoRepository
from app.services.logo_download import DownloadedLogo

AuthorizationHeader = Callable[..., dict[str, str]]


def webp() -> bytes:
    output = io.BytesIO()
    Image.new("RGBA", (96, 48), (10, 10, 10, 255)).save(output, "WEBP")
    return output.getvalue()


def test_a_saved_logo_is_served_to_anyone_and_credited_on_the_sheet(
    api: TestClient, authorization: AuthorizationHeader, database_engine: Engine
) -> None:
    image = webp()
    InstrumentLogoRepository(database_engine).save_all(
        [
            DownloadedLogo(
                symbol="KO",
                kind=LogoKind.COMPANY_LOGO,
                media_type="image/webp",
                image=image,
                source_page="https://commons.wikimedia.org/wiki/File:Coca-Cola_logo.svg",
                licence="Public domain",
                author="The Coca-Cola Company",
                fetched_at=datetime(2026, 11, 10, tzinfo=UTC),
            )
        ]
    )

    # Sans jeton : un logo n'est pas un cours
    served = api.get("/api/v1/market/public/logos/KO")
    sheet = api.get("/api/v1/market/instruments/KO", headers=authorization()).json()

    assert served.status_code == 200
    assert served.headers["content-type"] == "image/webp"
    assert served.headers["cache-control"] == "public, max-age=604800"
    assert served.content == image
    # Le catalogue entier, gardé en mémoire, se renouvelle avec les logos (EXT-65)
    catalogue = api.get("/api/v1/market/instruments", headers=authorization()).json()
    logo_urls = {item["symbol"]: item["logoUrl"] for item in catalogue}
    assert logo_urls["KO"] == "/api/v1/market/public/logos/KO"
    assert logo_urls["SFBT"] is None
    assert sheet["logo"] == {
        "kind": "COMPANY_LOGO",
        "licence": "Public domain",
        "author": "The Coca-Cola Company",
        "sourcePage": "https://commons.wikimedia.org/wiki/File:Coca-Cola_logo.svg",
    }


def test_without_an_image_the_answer_is_404_and_the_sheet_has_no_logo(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    missing = api.get("/api/v1/market/public/logos/SFBT")
    sheet = api.get("/api/v1/market/instruments/SFBT", headers=authorization()).json()

    assert missing.status_code == 404
    assert missing.json()["code"] == "LOGO_NOT_FOUND"
    assert sheet["logo"] is None
