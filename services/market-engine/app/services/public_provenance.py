"""D'où viennent les chiffres de la page d'accueil (ADR-033 D4).

Un chiffre compté par Floorlight cite les sites officiels de ses données de départ : la place de
cotation d'une action ou d'un contrat, les courbes des taux d'une obligation, les banques centrales
d'une devise. Aucune de ces adresses n'est une page de Floorlight.
"""

import json
from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from datetime import date, datetime
from functools import lru_cache
from pathlib import Path

from app.domain.instrument import AssetClass, Instrument
from app.services.data_source_repository import DataSource
from app.services.official_links import CENTRAL_BANKS, MARKET_SITES

ALEMBIC_DATA = Path(__file__).resolve().parents[2] / "alembic" / "data"
CATALOGUE_FILE = ALEMBIC_DATA / "catalogue_elargi.json"
# Chaque fichier de calendriers dit dans sa description le jour de son relevé
CALENDAR_FILES = (
    ("calendriers_des_places_2026_2027.json", date(2026, 10, 28)),
    ("calendriers_nouvelles_places_2026_2027.json", date(2026, 10, 30)),
)
# Une obligation n'a pas de place : son prix vient des courbes officielles (ADR-014)
BOND_SOURCE_CODES = ("US_TREASURY", "BUNDESBANK_YIELD_CURVE", "ECB_YIELD_CURVE")


@dataclass(frozen=True, slots=True)
class OfficialOrigin:
    """Une source officielle : son nom, son site, la date de sa donnée et le dernier relevé."""

    name: str
    url: str
    data_date: date | None
    retrieved_at: datetime | None


@lru_cache(maxsize=1)
def catalogue_built_at() -> datetime:
    """Quand le catalogue élargi a été construit (ADR-016)."""
    document = json.loads(CATALOGUE_FILE.read_text(encoding="utf-8"))
    return datetime.fromisoformat(document["builtAt"])


@lru_cache(maxsize=1)
def _calendar_days() -> dict[str, date]:
    days: dict[str, date] = {}
    for file_name, retrieved_on in CALENDAR_FILES:
        document = json.loads((ALEMBIC_DATA / file_name).read_text(encoding="utf-8"))
        days.update(dict.fromkeys(document["markets"], retrieved_on))
    return days


def place_origin(market_code: str, checked_at: Mapping[str, datetime]) -> OfficialOrigin | None:
    """Le site officiel d'une place, son calendrier relevé et la dernière lecture du site."""
    site = MARKET_SITES.get(market_code)
    if site is None:
        return None
    return OfficialOrigin(
        name=site.label,
        url=site.url,
        data_date=_calendar_days().get(market_code),
        retrieved_at=checked_at.get(site.url),
    )


def _places_origins(
    instruments: Iterable[Instrument], checked_at: Mapping[str, datetime]
) -> list[OfficialOrigin]:
    """Une ligne par site officiel, même si plusieurs marchés le partagent (CME, ICE)."""
    built_on = catalogue_built_at().date()
    origins: dict[str, OfficialOrigin] = {}
    for instrument in instruments:
        site = MARKET_SITES.get(instrument.market_code)
        if site is not None:
            origins[site.url] = OfficialOrigin(
                name=site.label,
                url=site.url,
                data_date=built_on,
                retrieved_at=checked_at.get(site.url),
            )
    return sorted(origins.values(), key=lambda origin: origin.name)


def _central_banks_origins(checked_at: Mapping[str, datetime]) -> list[OfficialOrigin]:
    """Une devise n'a pas de place : elle est citée par sa banque centrale."""
    built_on = catalogue_built_at().date()
    banks = {bank.url: bank for bank in CENTRAL_BANKS.values()}
    return sorted(
        (
            OfficialOrigin(
                name=bank.label,
                url=bank.url,
                data_date=built_on,
                retrieved_at=checked_at.get(bank.url),
            )
            for bank in banks.values()
        ),
        key=lambda origin: origin.name,
    )


def _curves_origins(sources: Mapping[str, DataSource]) -> list[OfficialOrigin]:
    return [
        OfficialOrigin(
            name=source.name,
            url=source.url,
            data_date=None if source.retrieved_at is None else source.retrieved_at.date(),
            retrieved_at=source.retrieved_at,
        )
        for source in (sources[code] for code in BOND_SOURCE_CODES if code in sources)
        if source.url is not None
    ]


def class_origins(
    asset_class: AssetClass,
    instruments: Iterable[Instrument],
    checked_at: Mapping[str, datetime],
    sources: Mapping[str, DataSource],
) -> list[OfficialOrigin]:
    """Les sites officiels derrière une classe d'actifs du catalogue."""
    if asset_class is AssetClass.BOND:
        return _curves_origins(sources)
    if asset_class is AssetClass.FOREX:
        return _central_banks_origins(checked_at)
    return _places_origins(
        (item for item in instruments if item.asset_class is asset_class), checked_at
    )
