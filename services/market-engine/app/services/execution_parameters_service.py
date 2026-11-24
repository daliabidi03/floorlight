"""Paramètres du modèle d'exécution réglés par l'administrateur (TRD-02, ADM-06, ADR-002 D7).

Un jeu de paramètres par classe d'actif. Chaque changement est refusé si les paramètres ont
changé depuis leur lecture (version, 409), augmente la version (enregistrée avec chaque
exécution) et est inscrit au journal d'audit dans la même transaction.
"""

from dataclasses import dataclass, fields
from datetime import datetime
from decimal import Decimal

from pydantic.alias_generators import to_camel
from sqlalchemy import Engine, RowMapping, text

from app.domain.decimals import without_trailing_zeros
from app.services.audit_outbox import Author, record_action
from app.services.errors import ConflictError
from floorlight_execution_model import AssetClass, ExecutionParameters

AUDIT_ACTION = "EXECUTION_PARAMETERS_CHANGED"
ASSET_CLASS_ORDER = list(AssetClass)
CHANGED_MESSAGE = (
    "Les paramètres d'exécution ont été modifiés entre-temps : rechargez la page, puis recommencez."
)
COLUMNS = [field.name for field in fields(ExecutionParameters)]


@dataclass(frozen=True, slots=True)
class ExecutionParametersView:
    asset_class: AssetClass
    parameters: ExecutionParameters
    version: int
    updated_at: datetime


@dataclass(frozen=True, slots=True)
class ExecutionParametersChange:
    parameters: ExecutionParameters
    expected_version: int


class ExecutionParametersService:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    def current(self) -> list[ExecutionParametersView]:
        with self.engine.connect() as connection:
            rows = connection.execute(text("SELECT * FROM execution_parameters")).mappings()
            views = [_to_view(row) for row in rows]
        return sorted(views, key=lambda view: ASSET_CLASS_ORDER.index(view.asset_class))

    def of(self, asset_class: AssetClass) -> ExecutionParametersView:
        return next(view for view in self.current() if view.asset_class is asset_class)

    def update(
        self, asset_class: AssetClass, change: ExecutionParametersChange, author: Author
    ) -> ExecutionParametersView:
        with self.engine.begin() as connection:
            row = (
                connection.execute(
                    text(
                        "SELECT * FROM execution_parameters WHERE asset_class = :asset_class "
                        "FOR UPDATE"
                    ),
                    {"asset_class": asset_class.value},
                )
                .mappings()
                .one()
            )
            before = _to_view(row)
            if before.version != change.expected_version:
                raise ConflictError("PARAMETERS_CHANGED", CHANGED_MESSAGE)
            details = _changes(before.parameters, change.parameters)
            if details:
                connection.execute(
                    text(
                        """
                        UPDATE execution_parameters
                        SET spread_bps = :spread_bps, commission_bps = :commission_bps,
                            impact_coefficient = :impact_coefficient,
                            max_participation = :max_participation,
                            default_annual_volatility = :default_annual_volatility,
                            default_daily_volume = :default_daily_volume,
                            version = version + 1, updated_by = :user_id, updated_at = :now
                        WHERE asset_class = :asset_class
                        """
                    ),
                    {
                        **{name: getattr(change.parameters, name) for name in COLUMNS},
                        "user_id": author.user.user_id,
                        "now": author.now,
                        "asset_class": asset_class.value,
                    },
                )
                record_action(
                    connection, author, AUDIT_ACTION, ("ASSET_CLASS", asset_class.value), details
                )
        return self.of(asset_class)


def _to_view(row: RowMapping) -> ExecutionParametersView:
    return ExecutionParametersView(
        asset_class=AssetClass(row["asset_class"]),
        parameters=ExecutionParameters(**{name: Decimal(row[name]) for name in COLUMNS}),
        version=row["version"],
        updated_at=row["updated_at"],
    )


def _changes(before: ExecutionParameters, after: ExecutionParameters) -> dict[str, str]:
    """Valeurs modifiées, « avant → après », sous leur nom de l'API : détails de l'audit."""
    return {
        to_camel(name): f"{_plain(getattr(before, name))} → {_plain(getattr(after, name))}"
        for name in COLUMNS
        if getattr(before, name) != getattr(after, name)
    }


def _plain(value: Decimal) -> str:
    """5.0000 → « 5 », 0.0500 → « 0.05 » : lisible dans le journal d'audit."""
    return format(without_trailing_zeros(value), "f")
