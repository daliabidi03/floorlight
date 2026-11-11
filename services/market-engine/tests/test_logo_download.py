"""Téléchargement des logos (EXT-65), avec une fausse source Wikimedia (aucun accès au réseau)."""

import io
from collections.abc import Sequence
from datetime import UTC, datetime

from PIL import Image

from app.domain.instrument_logo import LogoKind, LogoTarget
from app.services.logo_download import (
    WIKIMEDIA_USER_AGENT,
    CommonsFile,
    collect_logos,
    shrink_to_webp,
)

NOW = datetime(2026, 11, 10, 20, 0, tzinfo=UTC)


def png(width: int, height: int) -> bytes:
    output = io.BytesIO()
    Image.new("RGBA", (width, height), (200, 30, 30, 255)).save(output, "PNG")
    return output.getvalue()


class FakeSource:
    def __init__(self) -> None:
        self.downloads: list[str] = []

    def item_files(self, items: Sequence[str], properties: Sequence[str]) -> dict[str, str]:
        files = {"Q3295867": "The_Coca-Cola_Company_logo.svg", "Q897": "Gold-crystals.jpg"}
        return {item: files[item] for item in items if item in files}

    def country_flags(self) -> dict[str, str]:
        return {"US": "Flag of the United States.svg"}

    def commons_files(self, titles: Sequence[str]) -> dict[str, CommonsFile]:
        return {
            title: CommonsFile(
                title=title,
                thumbnail_url=f"https://upload.example/{title}.png",
                page_url=f"https://commons.wikimedia.org/wiki/File:{title}",
                licence="Public domain",
                author="Auteur",
            )
            for title in titles
        }

    def download(self, url: str) -> bytes:
        self.downloads.append(url)
        return png(400, 200)


def test_each_target_gets_its_licensed_image_and_a_shared_file_is_downloaded_once() -> None:
    source = FakeSource()
    targets = [
        LogoTarget("KO", LogoKind.COMPANY_LOGO, "Q3295867"),
        LogoTarget("GC", LogoKind.COMMODITY, "Q897"),
        LogoTarget("SPX", LogoKind.FLAG, country_code="US"),
        LogoTarget("UST-2035", LogoKind.FLAG, country_code="US"),
        LogoTarget("SFBT", LogoKind.COMPANY_LOGO, "Q2205893"),
    ]

    logos, missing = collect_logos(targets, source, NOW)

    by_symbol = {logo.symbol: logo for logo in logos}
    assert sorted(by_symbol) == ["GC", "KO", "SPX", "UST-2035"]
    # Wikidata écrit « _ », Commons des espaces : le même fichier
    assert by_symbol["KO"].source_page.endswith("The Coca-Cola Company logo.svg")
    assert by_symbol["KO"].licence == "Public domain"
    assert by_symbol["KO"].media_type == "image/webp"
    # Le drapeau américain sert l'indice et l'obligation : téléchargé une seule fois
    assert len(source.downloads) == 3
    # SFBT : aucun logo sur Wikidata, monogramme à l'écran
    assert missing == ["SFBT"]


def alpha_at(image: Image.Image, x: int, y: int) -> int:
    pixel = image.convert("RGBA").getpixel((x, y))
    assert isinstance(pixel, tuple)
    return int(pixel[3])


def test_every_image_becomes_a_96_pixel_square_a_logo_whole_with_a_margin() -> None:
    flag = Image.open(io.BytesIO(shrink_to_webp(png(400, 200), LogoKind.FLAG)))
    logo = Image.open(io.BytesIO(shrink_to_webp(png(400, 200), LogoKind.COMPANY_LOGO)))

    assert (flag.format, flag.size) == ("WEBP", (96, 96))
    # Recadré au centre : aucun bord transparent
    assert alpha_at(flag, 0, 0) == 255
    assert logo.size == (96, 96)
    # Un logo en largeur reste entier, posé au centre : le coin reste transparent
    assert alpha_at(logo, 0, 0) == 0
    assert alpha_at(logo, 48, 48) == 255


def test_the_wikimedia_client_names_a_contact_in_plain_ascii() -> None:
    # Politique des robots de Wikimedia : un lien de contact ; un en-tête HTTP : de l'ASCII
    assert "https://" in WIKIMEDIA_USER_AGENT
    assert WIKIMEDIA_USER_AGENT.isascii()
