"""Lecture des réglages et des paramètres de simulation dans le schéma `market`."""

from collections.abc import Mapping, Sequence
from dataclasses import asdict, dataclass
from datetime import date
from decimal import Decimal
from typing import Any

from sqlalchemy import Engine, text

from app.domain.engine_settings import EngineSettings, MarketMode, SettingsVersions


@dataclass(frozen=True, slots=True)
class ModelParameters:
    model: str
    values: Mapping[str, Any]


@dataclass(frozen=True, slots=True)
class YieldCurveRecord:
    currency: str
    curve_date: date
    level: float
    slope: float
    curvature: float
    decay_time: float
    source: str


@dataclass(frozen=True, slots=True)
class CurveParametersRecord:
    currency: str
    mean_reversion: float
    level_volatility: float
    slope_volatility: float
    curvature_volatility: float


class SimulationRepository:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    def engine_settings(self) -> EngineSettings:
        query = text(
            """
            SELECT mode, tick_interval_ms, is_session_schedule_enforced, replay_speed,
                   replay_start_date, version, updated_at, parameters_version
            FROM engine_settings
            WHERE id = 1
            """
        )
        with self.engine.connect() as connection:
            row = connection.execute(query).mappings().one()
        return EngineSettings(
            mode=MarketMode(row["mode"]),
            tick_interval_ms=row["tick_interval_ms"],
            is_session_schedule_enforced=row["is_session_schedule_enforced"],
            replay_speed=row["replay_speed"],
            replay_start_date=row["replay_start_date"],
            version=row["version"],
            updated_at=row["updated_at"],
            parameters_version=row["parameters_version"],
        )

    def versions(self) -> SettingsVersions:
        """Versions des réglages et des paramètres : le fil les relit chaque seconde."""
        with self.engine.connect() as connection:
            row = (
                connection.execute(
                    text("SELECT version, parameters_version FROM engine_settings WHERE id = 1")
                )
                .mappings()
                .one()
            )
        return SettingsVersions(row["version"], row["parameters_version"])

    def model_parameters(self) -> dict[str, ModelParameters]:
        query = text("SELECT symbol, model, parameters FROM simulation_parameters")
        with self.engine.connect() as connection:
            rows = connection.execute(query).mappings()
            return {
                row["symbol"]: ModelParameters(row["model"], dict(row["parameters"]))
                for row in rows
            }

    def latest_yield_curves(self) -> dict[str, YieldCurveRecord]:
        """La courbe la plus récente de chaque devise."""
        query = text(
            """
            SELECT DISTINCT ON (currency)
                   currency, curve_date, level, slope, curvature, decay_time, source
            FROM yield_curves
            ORDER BY currency, curve_date DESC
            """
        )
        with self.engine.connect() as connection:
            rows = connection.execute(query).mappings()
            return {row["currency"]: YieldCurveRecord(**row) for row in rows}

    def save_yield_curves(self, curves: Sequence[YieldCurveRecord]) -> None:
        """Enregistre des courbes datées ; une courbe déjà connue ce jour-là est remplacée."""
        if not curves:
            return
        statement = text(
            """
            INSERT INTO yield_curves
                (currency, curve_date, level, slope, curvature, decay_time, source)
            VALUES (:currency, :curve_date, :level, :slope, :curvature, :decay_time, :source)
            ON CONFLICT (currency, curve_date) DO UPDATE SET
                level = EXCLUDED.level, slope = EXCLUDED.slope, curvature = EXCLUDED.curvature,
                decay_time = EXCLUDED.decay_time, source = EXCLUDED.source
            """
        )
        with self.engine.begin() as connection:
            connection.execute(statement, [asdict(curve) for curve in curves])

    def curve_parameters(self) -> dict[str, CurveParametersRecord]:
        query = text(
            """
            SELECT currency, mean_reversion, level_volatility, slope_volatility,
                   curvature_volatility
            FROM curve_parameters
            """
        )
        with self.engine.connect() as connection:
            rows = connection.execute(query).mappings()
            return {row["currency"]: CurveParametersRecord(**row) for row in rows}

    def reference_prices(self) -> dict[str, Decimal]:
        query = text("SELECT symbol, reference_price FROM instruments WHERE is_active")
        with self.engine.connect() as connection:
            rows = connection.execute(query).mappings()
            return {row["symbol"]: Decimal(row["reference_price"]) for row in rows}
