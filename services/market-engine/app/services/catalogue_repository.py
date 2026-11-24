"""Lecture du catalogue (places de cotation, instruments) dans le schéma `market`.

Requêtes SQL écrites en clair, paramétrées (jamais de texte concaténé) : on lit ce qui est
réellement exécuté.
"""

from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from datetime import date, time
from decimal import Decimal
from typing import Any
from zoneinfo import ZoneInfo

from sqlalchemy import Engine, RowMapping, inspect, text

from app.domain.decimals import without_trailing_zeros
from app.domain.instrument import AssetClass, Instrument, Location, Market
from app.domain.quote_route import QuoteProvider, QuoteRoute
from app.domain.sector_taxonomy import Sector
from app.domain.trading_session import SessionWindow, WeeklySchedule, WeeklyTime

_INSTRUMENT_COLUMNS = """
    symbol, name, asset_class, market_code, currency, tick_size, lot_size, description,
    attributes, is_active, history_symbol, quote_provider, quote_delay_minutes, sector, is_featured,
    EXISTS (SELECT 1 FROM instrument_logos logo WHERE logo.symbol = instruments.symbol) AS has_logo
"""


_WHOLE_CATALOGUE = (
    "SELECT symbol, history_symbol, asset_class FROM instruments ORDER BY display_order"
)
_ORIGINAL_CATALOGUE = (
    "SELECT symbol, history_symbol, asset_class FROM instruments WHERE is_featured "
    "ORDER BY display_order"
)


@dataclass(frozen=True, slots=True)
class IndexList:
    """Une liste de constituants (S&P 500, CAC 40…) et la page qui la publie (ADR-016 D1)."""

    code: str
    name: str
    source_url: str


@dataclass(frozen=True, slots=True)
class ReferencePrice:
    """Prix de départ de la simulation quand aucun historique n'est importé, et sa source."""

    value: Decimal
    as_of: date
    source: str


class CatalogueRepository:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    def list_markets(self) -> list[Market]:
        query = text(
            """
            SELECT code, name, timezone, schedule, city, latitude, longitude, reference_symbol
            FROM markets ORDER BY display_order
            """
        )
        with self.engine.connect() as connection:
            return [_to_market(row) for row in connection.execute(query).mappings()]

    def list_instruments(
        self, asset_class: AssetClass | None = None, include_inactive: bool = False
    ) -> list[Instrument]:
        query = text(
            f"""
            SELECT {_INSTRUMENT_COLUMNS}
            FROM instruments
            WHERE (CAST(:asset_class AS text) IS NULL OR asset_class = :asset_class)
              AND (is_active OR :include_inactive)
            ORDER BY display_order
            """  # noqa: S608 : seule une liste de colonnes constante est insérée
        )
        parameters = {
            "asset_class": asset_class.value if asset_class else None,
            "include_inactive": include_inactive,
        }
        with self.engine.connect() as connection:
            rows = connection.execute(query, parameters).mappings()
            return [_to_instrument(row) for row in rows]

    def active_symbols(self, symbols: Sequence[str]) -> set[str]:
        """Ceux des symboles demandés qui sont au catalogue et actifs, en une lecture ciblée
        (le catalogue entier compte plus de 1 000 instruments, ADR-016 D11)."""
        query = text("SELECT symbol FROM instruments WHERE symbol = ANY(:symbols) AND is_active")
        with self.engine.connect() as connection:
            rows = connection.execute(query, {"symbols": list(symbols)}).scalars()
            return set(rows)

    def catalogue_version(self) -> tuple[int, int]:
        """Nombre d'instruments (actifs ou non) et somme de leurs numéros de version, plus le nombre
        de logos : un nouveau téléchargement (`task data:logos`) renouvelle aussi le catalogue."""
        query = text(
            "SELECT count(*), coalesce(sum(version), 0) + (SELECT count(*) FROM instrument_logos) "
            "FROM instruments"
        )
        with self.engine.connect() as connection:
            count, version_sum = connection.execute(query).one()
        return int(count), int(version_sum)

    def find_instrument(self, symbol: str) -> Instrument | None:
        query = text(
            f"SELECT {_INSTRUMENT_COLUMNS} FROM instruments WHERE symbol = :symbol"  # noqa: S608
        )
        with self.engine.connect() as connection:
            row = connection.execute(query, {"symbol": symbol}).mappings().first()
        return _to_instrument(row) if row is not None else None

    def reference_of(self, symbol: str) -> ReferencePrice | None:
        """Prix de départ de l'instrument : sa valeur, sa date et sa source."""
        query = text(
            """
            SELECT reference_price, reference_price_as_of, reference_price_source
            FROM instruments WHERE symbol = :symbol
            """
        )
        with self.engine.connect() as connection:
            row = connection.execute(query, {"symbol": symbol}).mappings().first()
        if row is None:
            return None
        return ReferencePrice(
            without_trailing_zeros(Decimal(row["reference_price"])),
            row["reference_price_as_of"],
            row["reference_price_source"],
        )

    def quote_routes(self) -> dict[str, QuoteRoute]:
        """Route de chaque instrument actif coté par un fournisseur (mode Réel différé)."""
        return {
            instrument.symbol: instrument.quote_route
            for instrument in self.list_instruments()
            if instrument.quote_route is not None
        }

    def provider_price_scales(self) -> dict[str, Decimal]:
        """Facteur à appliquer aux prix du fournisseur, pour les instruments où il n'est pas 1
        (ex. le blé, coté en cents américains par Yahoo : 0,01)."""
        query = text(
            "SELECT symbol, provider_price_scale FROM instruments WHERE provider_price_scale <> 1"
        )
        with self.engine.connect() as connection:
            rows = connection.execute(query).mappings()
            return {row["symbol"]: Decimal(row["provider_price_scale"]) for row in rows}

    def history_symbols(self) -> dict[str, str]:
        """Symbole de chaque instrument actif chez le fournisseur d'historique (ex. KO → « KO »,
        TTE → « TTE.PA ») ; les obligations n'en ont pas : leur prix vient de la courbe des taux."""
        query = text(
            """
            SELECT symbol, history_symbol FROM instruments
            WHERE is_active AND history_symbol IS NOT NULL
            ORDER BY display_order
            """
        )
        with self.engine.connect() as connection:
            rows = connection.execute(query).mappings()
            return {row["symbol"]: row["history_symbol"] for row in rows}

    def index_lists_of(self, symbol: str) -> list[IndexList]:
        """Les listes d'indices dont l'instrument fait partie, dans l'ordre des listes."""
        query = text(
            """
            SELECT l.code, l.name, l.source_url FROM index_members m
            JOIN index_lists l ON l.code = m.index_code
            WHERE m.symbol = :symbol ORDER BY l.code
            """
        )
        with self.engine.connect() as connection:
            rows = connection.execute(query, {"symbol": symbol}).mappings()
            return [IndexList(row["code"], row["name"], row["source_url"]) for row in rows]

    def original_symbols(self) -> list[tuple[str, str | None, str]]:
        """Le catalogue d'avant l'étape D (ADR-016), actif ou non : symbole, symbole d'historique,
        classe d'actif. La migration 0026 le marque `is_featured` ; avant elle, c'est tout le
        catalogue. Le constructeur du catalogue élargi se relance ainsi à l'identique."""
        has_flag = "is_featured" in {
            column["name"] for column in inspect(self.engine).get_columns("instruments")
        }
        query = text(_ORIGINAL_CATALOGUE if has_flag else _WHOLE_CATALOGUE)
        with self.engine.connect() as connection:
            rows = connection.execute(query).mappings()
            return [(row["symbol"], row["history_symbol"], row["asset_class"]) for row in rows]


def _to_market(row: RowMapping) -> Market:
    schedule = row["schedule"]
    until = schedule.get("calendarUntil")
    return Market(
        code=row["code"],
        name=row["name"],
        schedule=schedule_from_json(row["timezone"], schedule),
        calendar_source=schedule.get("calendarSource"),
        calendar_until=date.fromisoformat(until) if until else None,
        schedule_note=schedule.get("note"),
        location=None
        if row["city"] is None
        else Location(row["city"], float(row["latitude"]), float(row["longitude"])),
        reference_symbol=row["reference_symbol"],
    )


def schedule_from_json(timezone: str, schedule: Mapping[str, Any]) -> WeeklySchedule:
    """Horaires en JSON : {"windows": [{"opens": "MON 09:30", …}], "tradingDayStartsAt": …,
    "closedDates": ["2026-12-25", …], "earlyCloses": {"2026-12-24": "13:00", …}}."""
    windows = tuple(
        SessionWindow(
            opens=WeeklyTime.parse(window["opens"]),
            closes=WeeklyTime.parse(window["closes"]),
            pre_open_minutes=int(window.get("preOpenMinutes", 0)),
        )
        for window in schedule["windows"]
    )
    day_starts_at = time.fromisoformat(str(schedule.get("tradingDayStartsAt", "00:00")))
    return WeeklySchedule(
        ZoneInfo(timezone),
        windows,
        day_starts_at,
        closed_dates=frozenset(date.fromisoformat(day) for day in schedule.get("closedDates", [])),
        early_closes={
            date.fromisoformat(day): time.fromisoformat(closes_at)
            for day, closes_at in schedule.get("earlyCloses", {}).items()
        },
    )


def _to_instrument(row: RowMapping) -> Instrument:
    return Instrument(
        symbol=row["symbol"],
        name=row["name"],
        asset_class=AssetClass(row["asset_class"]),
        market_code=row["market_code"],
        currency=row["currency"],
        tick_size=without_trailing_zeros(Decimal(row["tick_size"])),
        lot_size=without_trailing_zeros(Decimal(row["lot_size"])),
        description=row["description"],
        is_active=row["is_active"],
        attributes=dict(row["attributes"]),
        quote_route=_quote_route(row),
        sector=Sector(row["sector"]) if row["sector"] is not None else None,
        is_featured=row["is_featured"],
        has_logo=row["has_logo"],
    )


def _quote_route(row: RowMapping) -> QuoteRoute | None:
    """Yahoo est interrogé avec le symbole d'historique ; la BCT avec le sigle de la devise de
    base de la paire (le cours est en dinars) ; une obligation calculée sur sa courbe officielle,
    avec son propre symbole."""
    provider = row["quote_provider"]
    if provider is None:
        return None
    match QuoteProvider(provider):
        case QuoteProvider.YAHOO_FINANCE:
            ticker = row["history_symbol"]
        case QuoteProvider.BCT:
            ticker = row["attributes"].get("baseCurrency")
        case QuoteProvider.OFFICIAL_CURVE:
            ticker = row["symbol"]
    if not ticker:
        return None
    return QuoteRoute(QuoteProvider(provider), str(ticker), row["quote_delay_minutes"])
