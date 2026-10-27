"""Lecture du catalogue (places de cotation, instruments) dans le schéma `market`.

Requêtes SQL écrites en clair, paramétrées (jamais de texte concaténé) : on lit ce qui est
réellement exécuté.
"""

from collections.abc import Mapping
from datetime import time
from decimal import Decimal
from typing import Any
from zoneinfo import ZoneInfo

from sqlalchemy import Engine, RowMapping, text

from app.domain.instrument import AssetClass, Instrument, Market
from app.domain.trading_session import SessionWindow, WeeklySchedule, WeeklyTime

_INSTRUMENT_COLUMNS = """
    symbol, name, asset_class, market_code, currency, tick_size, lot_size, description,
    attributes, is_active
"""


class CatalogueRepository:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    def list_markets(self) -> list[Market]:
        query = text("SELECT code, name, timezone, schedule FROM markets ORDER BY display_order")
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

    def find_instrument(self, symbol: str) -> Instrument | None:
        query = text(
            f"SELECT {_INSTRUMENT_COLUMNS} FROM instruments WHERE symbol = :symbol"  # noqa: S608
        )
        with self.engine.connect() as connection:
            row = connection.execute(query, {"symbol": symbol}).mappings().first()
        return _to_instrument(row) if row is not None else None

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


def _to_market(row: RowMapping) -> Market:
    return Market(
        code=row["code"],
        name=row["name"],
        schedule=schedule_from_json(row["timezone"], row["schedule"]),
    )


def schedule_from_json(timezone: str, schedule: Mapping[str, Any]) -> WeeklySchedule:
    """Horaires en JSON : {"windows": [{"opens": "MON 09:30", …}], "tradingDayStartsAt": …}."""
    windows = tuple(
        SessionWindow(
            opens=WeeklyTime.parse(window["opens"]),
            closes=WeeklyTime.parse(window["closes"]),
            pre_open_minutes=int(window.get("preOpenMinutes", 0)),
        )
        for window in schedule["windows"]
    )
    day_starts_at = time.fromisoformat(str(schedule.get("tradingDayStartsAt", "00:00")))
    return WeeklySchedule(ZoneInfo(timezone), windows, day_starts_at)


def _to_instrument(row: RowMapping) -> Instrument:
    return Instrument(
        symbol=row["symbol"],
        name=row["name"],
        asset_class=AssetClass(row["asset_class"]),
        market_code=row["market_code"],
        currency=row["currency"],
        tick_size=Decimal(row["tick_size"]).normalize(),
        lot_size=Decimal(row["lot_size"]).normalize(),
        description=row["description"],
        is_active=row["is_active"],
        attributes=dict(row["attributes"]),
    )
