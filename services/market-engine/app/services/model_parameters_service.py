"""Paramètres des modèles de prix réglés par l'administrateur (ADM-06, ADR-007 D18).

Chaque changement :
- est refusé si les paramètres ont changé depuis leur lecture (version, 409), ou s'ils ne sont pas
  ceux du modèle, dans leurs bornes (422) ;
- est inscrit dans la boîte d'envoi du journal d'audit, dans la même transaction ;
- augmente `engine_settings.parameters_version` : le fil des prix se reconstruit dans la seconde
  avec les nouveaux paramètres, en repartant des derniers prix publiés.
"""

import json
from collections.abc import Mapping
from dataclasses import dataclass
from datetime import datetime

from sqlalchemy import Connection, Engine, text

from app.domain.instrument import AssetClass
from app.domain.model_parameters import (
    CURVE_PARAMETERS,
    INSTRUMENT_PARAMETERS,
    ParameterName,
    SimulationModel,
    check_parameters,
)
from app.services.audit_outbox import Author, record_action
from app.services.errors import (
    ConflictError,
    InstrumentNotFoundError,
    NotFoundError,
    RuleViolationError,
)

AUDIT_ACTION = "SIMULATION_PARAMETERS_CHANGED"
ASSET_CLASS_ORDER = list(AssetClass)
# Colonnes de `curve_parameters`, par paramètre
CURVE_COLUMNS: Mapping[ParameterName, str] = {
    ParameterName.MEAN_REVERSION: "mean_reversion",
    ParameterName.LEVEL_VOLATILITY: "level_volatility",
    ParameterName.SLOPE_VOLATILITY: "slope_volatility",
    ParameterName.CURVATURE_VOLATILITY: "curvature_volatility",
}
CHANGED_MESSAGE = (
    "Les paramètres ont été modifiés entre-temps : rechargez la page, puis recommencez."
)


@dataclass(frozen=True, slots=True)
class InstrumentParameters:
    symbol: str
    name: str
    asset_class: AssetClass
    currency: str
    model: SimulationModel
    values: Mapping[ParameterName, float]
    # Valeurs reçues à la création, rétablies par « Réinitialiser » (ADR-022 D11)
    defaults: Mapping[ParameterName, float]
    version: int
    updated_at: datetime


@dataclass(frozen=True, slots=True)
class CurveParameters:
    currency: str
    values: Mapping[ParameterName, float]
    defaults: Mapping[ParameterName, float]
    version: int
    updated_at: datetime


@dataclass(frozen=True, slots=True)
class ParametersView:
    instruments: list[InstrumentParameters]
    curves: list[CurveParameters]


@dataclass(frozen=True, slots=True)
class ParametersChange:
    values: Mapping[ParameterName, float]
    expected_version: int


class ModelParametersService:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    def current(self) -> ParametersView:
        return ParametersView(self._instruments(), self._curves())

    def update_instrument(
        self, symbol: str, change: ParametersChange, author: Author
    ) -> InstrumentParameters:
        with self.engine.begin() as connection:
            row = (
                connection.execute(
                    text(
                        """
                        SELECT p.model, p.parameters, p.version
                        FROM simulation_parameters p JOIN instruments i USING (symbol)
                        WHERE p.symbol = :symbol AND i.is_active
                        FOR UPDATE OF p
                        """
                    ),
                    {"symbol": symbol},
                )
                .mappings()
                .one_or_none()
            )
            if row is None:
                raise InstrumentNotFoundError(symbol)
            _check(row["version"], INSTRUMENT_PARAMETERS[SimulationModel(row["model"])], change)
            stored: dict[str, float] = dict(row["parameters"])
            details = _changes({name: stored[name.value] for name in change.values}, change.values)
            if details:
                updated = {**stored, **{name.value: value for name, value in change.values.items()}}
                connection.execute(
                    text(
                        """
                        UPDATE simulation_parameters
                        SET parameters = CAST(:parameters AS jsonb), version = version + 1,
                            updated_by = :user_id, updated_at = :now
                        WHERE symbol = :symbol
                        """
                    ),
                    {
                        "parameters": json.dumps(updated),
                        "user_id": author.user.user_id,
                        "now": author.now,
                        "symbol": symbol,
                    },
                )
                _record(connection, ("INSTRUMENT", symbol), details, author)
        return next(item for item in self._instruments() if item.symbol == symbol)

    def update_curve(
        self, currency: str, change: ParametersChange, author: Author
    ) -> CurveParameters:
        with self.engine.begin() as connection:
            row = (
                connection.execute(
                    text(
                        """
                        SELECT mean_reversion, level_volatility, slope_volatility,
                               curvature_volatility, version
                        FROM curve_parameters WHERE currency = :currency FOR UPDATE
                        """
                    ),
                    {"currency": currency},
                )
                .mappings()
                .one_or_none()
            )
            if row is None:
                raise NotFoundError(
                    "CURVE_NOT_FOUND", f"Aucune courbe des taux n'est simulée en {currency}."
                )
            _check(row["version"], CURVE_PARAMETERS, change)
            stored = {name: float(row[column]) for name, column in CURVE_COLUMNS.items()}
            details = _changes(stored, change.values)
            if details:
                connection.execute(
                    text(
                        """
                        UPDATE curve_parameters
                        SET mean_reversion = :mean_reversion, level_volatility = :level_volatility,
                            slope_volatility = :slope_volatility,
                            curvature_volatility = :curvature_volatility,
                            version = version + 1, updated_by = :user_id, updated_at = :now
                        WHERE currency = :currency
                        """
                    ),
                    {
                        **{column: change.values[name] for name, column in CURVE_COLUMNS.items()},
                        "user_id": author.user.user_id,
                        "now": author.now,
                        "currency": currency,
                    },
                )
                _record(connection, ("YIELD_CURVE", currency), details, author)
        return next(item for item in self._curves() if item.currency == currency)

    def _instruments(self) -> list[InstrumentParameters]:
        query = text(
            """
            SELECT i.symbol, i.name, i.asset_class, i.currency, p.model, p.parameters,
                   p.default_parameters, p.version, p.updated_at
            FROM simulation_parameters p JOIN instruments i USING (symbol)
            WHERE i.is_active
            ORDER BY i.display_order
            """
        )
        with self.engine.connect() as connection:
            rows = connection.execute(query).mappings().all()
        instruments = []
        for row in rows:
            model = SimulationModel(row["model"])
            stored = row["parameters"]
            defaults = row["default_parameters"]
            instruments.append(
                InstrumentParameters(
                    symbol=row["symbol"],
                    name=row["name"],
                    asset_class=AssetClass(row["asset_class"]),
                    currency=row["currency"],
                    model=model,
                    values={
                        name: float(stored[name.value]) for name in INSTRUMENT_PARAMETERS[model]
                    },
                    defaults={
                        name: float(defaults[name.value]) for name in INSTRUMENT_PARAMETERS[model]
                    },
                    version=row["version"],
                    updated_at=row["updated_at"],
                )
            )
        # Par classe, puis dans l'ordre du catalogue (tri stable) : les instruments d'origine
        # d'abord, comme l'écran Marchés (ADR-016 D9)
        return sorted(instruments, key=lambda item: ASSET_CLASS_ORDER.index(item.asset_class))

    def _curves(self) -> list[CurveParameters]:
        query = text(
            """
            SELECT currency, mean_reversion, level_volatility, slope_volatility,
                   curvature_volatility, default_parameters, version, updated_at
            FROM curve_parameters ORDER BY currency
            """
        )
        with self.engine.connect() as connection:
            rows = connection.execute(query).mappings().all()
        return [
            CurveParameters(
                currency=row["currency"],
                values={name: float(row[column]) for name, column in CURVE_COLUMNS.items()},
                defaults={
                    name: float(row["default_parameters"][name.value]) for name in CURVE_COLUMNS
                },
                version=row["version"],
                updated_at=row["updated_at"],
            )
            for row in rows
        ]


def _check(version: int, expected: tuple[ParameterName, ...], change: ParametersChange) -> None:
    if version != change.expected_version:
        raise ConflictError("PARAMETERS_CHANGED", CHANGED_MESSAGE)
    problem = check_parameters(expected, change.values)
    if problem is not None:
        raise RuleViolationError(problem.code, problem.detail)


def _changes(
    before: Mapping[ParameterName, float], after: Mapping[ParameterName, float]
) -> dict[str, str]:
    """Valeurs modifiées, « avant → après » : détails de l'action d'audit."""
    return {
        name.value: f"{before[name]:g} → {after[name]:g}"
        for name in after
        if before[name] != after[name]
    }


def _record(
    connection: Connection, target: tuple[str, str], details: dict[str, str], author: Author
) -> None:
    """Nouvelle version des paramètres pour le fil des prix, et action pour le journal d'audit."""
    connection.execute(
        text("UPDATE engine_settings SET parameters_version = parameters_version + 1 WHERE id = 1")
    )
    record_action(connection, author, AUDIT_ACTION, target, details)
