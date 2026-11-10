"""Les logos des instruments en base (`instrument_logos`, EXT-65)."""

from collections.abc import Sequence
from dataclasses import dataclass

from sqlalchemy import Engine, text

from app.domain.instrument_logo import LogoKind
from app.services.logo_download import DownloadedLogo


@dataclass(frozen=True, slots=True)
class LogoImage:
    media_type: str
    image: bytes


@dataclass(frozen=True, slots=True)
class LogoCredit:
    """D'où vient l'image d'un instrument : affiché dans sa fiche (« Données et provenance »)."""

    kind: LogoKind
    licence: str
    author: str | None
    source_page: str


class InstrumentLogoRepository:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    def save_all(self, logos: Sequence[DownloadedLogo]) -> None:
        if not logos:
            return
        statement = text(
            """
            INSERT INTO instrument_logos
              (symbol, kind, media_type, image, source_page, licence, author, fetched_at)
            VALUES
              (:symbol, :kind, :media_type, :image, :source_page, :licence, :author, :fetched_at)
            ON CONFLICT (symbol) DO UPDATE SET
              kind = EXCLUDED.kind, media_type = EXCLUDED.media_type, image = EXCLUDED.image,
              source_page = EXCLUDED.source_page, licence = EXCLUDED.licence,
              author = EXCLUDED.author, fetched_at = EXCLUDED.fetched_at
            """
        )
        with self.engine.begin() as connection:
            connection.execute(
                statement,
                [
                    {
                        "symbol": logo.symbol,
                        "kind": logo.kind.value,
                        "media_type": logo.media_type,
                        "image": logo.image,
                        "source_page": logo.source_page,
                        "licence": logo.licence,
                        "author": logo.author,
                        "fetched_at": logo.fetched_at,
                    }
                    for logo in logos
                ],
            )

    def known_symbols(self) -> set[str]:
        with self.engine.connect() as connection:
            return set(connection.execute(text("SELECT symbol FROM instrument_logos")).scalars())

    def image_of(self, symbol: str) -> LogoImage | None:
        query = text("SELECT media_type, image FROM instrument_logos WHERE symbol = :symbol")
        with self.engine.connect() as connection:
            row = connection.execute(query, {"symbol": symbol}).one_or_none()
        return None if row is None else LogoImage(row.media_type, bytes(row.image))

    def credit_of(self, symbol: str) -> LogoCredit | None:
        query = text(
            "SELECT kind, licence, author, source_page FROM instrument_logos WHERE symbol = :symbol"
        )
        with self.engine.connect() as connection:
            row = connection.execute(query, {"symbol": symbol}).one_or_none()
        if row is None:
            return None
        return LogoCredit(LogoKind(row.kind), row.licence, row.author, row.source_page)
