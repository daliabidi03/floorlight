"""Schémas du modèle d'exécution : simulation interne (core-api) et paramètres (administrateur).

Montants en texte décimal (« 250.07 »), jamais en nombre à virgule flottante (CLAUDE.md §9).
"""

from datetime import datetime
from decimal import Decimal
from enum import StrEnum
from typing import Annotated

from pydantic import Field, PlainSerializer

from app.domain.decimals import without_trailing_zeros
from app.schemas.catalogue import CamelModel
from app.services.execution_parameters_service import ExecutionParametersView
from app.services.execution_service import SimulatedExecution
from floorlight_execution_model import (
    DEFAULT_PARAMETERS,
    AssetClass,
    ExecutionParameters,
    Fill,
    OrderSide,
    OrderType,
    OutcomeStatus,
    WaitReason,
)


class ExecutionAssetClass(StrEnum):
    """Classes d'actifs négociables, celles du modèle d'exécution : un indice ne s'achète pas."""

    EQUITY = "EQUITY"
    BOND = "BOND"
    COMMODITY = "COMMODITY"
    FOREX = "FOREX"


# Toujours en notation décimale : 0E-8 s'écrirait « 0.00000000 »
DecimalText = Annotated[Decimal, PlainSerializer(lambda value: format(value, "f"), return_type=str)]
PositiveDecimal = Annotated[Decimal, Field(gt=0, max_digits=24, decimal_places=10)]


class ExecutionSimulationRequest(CamelModel):
    symbol: str = Field(examples=["AAPL"])
    side: OrderSide
    order_type: OrderType
    quantity: PositiveDecimal = Field(description="Quantité qui reste à exécuter")
    limit_price: PositiveDecimal | None = None
    stop_price: PositiveDecimal | None = None
    is_stop_triggered: bool = Field(
        default=False, description="Seuil d'un ordre stop déjà franchi lors d'un passage précédent"
    )
    price: PositiveDecimal = Field(
        description="Dernier prix connu de core-api, en devise de cotation"
    )
    at: datetime | None = Field(
        default=None,
        description="Instant passé de l'ordre, pour les clients de démonstration rejoués "
        "(ADR-017) : la séance et la clôture d'un ordre « jour » sont jugées à cet instant, "
        "horaires imposés. Absent : maintenant.",
    )


class FillResponse(CamelModel):
    quantity: DecimalText
    price: DecimalText
    notional: DecimalText = Field(description="Prix fois quantité, en devise de cotation")
    commission: DecimalText = Field(description="Frais de courtage, en devise de cotation")
    spread_cost: DecimalText = Field(description="Coût de la demi-fourchette")
    impact_cost: DecimalText = Field(description="Coût de l'impact de la taille, arrondi compris")


class ExecutionInputsResponse(CamelModel):
    """Ce qui a servi au calcul, tracé avec l'exécution."""

    price: DecimalText
    spread_bps: DecimalText
    commission_bps: DecimalText
    annual_volatility: DecimalText
    average_daily_volume: DecimalText
    is_session_open: bool


class ExecutionSimulationResponse(CamelModel):
    status: OutcomeStatus
    wait_reason: WaitReason | None
    is_stop_triggered: bool
    fill: FillResponse | None
    model_version: str = Field(examples=["1.0.0"])
    parameters_version: int
    session_closes_at: datetime = Field(
        description="Clôture de la séance en cours, ou de la prochaine : fin d'un ordre « jour »"
    )
    inputs: ExecutionInputsResponse


def _fill(fill: Fill) -> FillResponse:
    return FillResponse(
        quantity=fill.quantity,
        price=fill.price,
        notional=fill.notional,
        commission=fill.commission,
        spread_cost=fill.spread_cost,
        impact_cost=fill.impact_cost,
    )


def to_simulation_response(result: SimulatedExecution) -> ExecutionSimulationResponse:
    outcome = result.outcome
    return ExecutionSimulationResponse(
        status=outcome.status,
        wait_reason=outcome.wait_reason,
        is_stop_triggered=outcome.is_stop_triggered,
        fill=None if outcome.fill is None else _fill(outcome.fill),
        model_version=outcome.model_version,
        parameters_version=result.parameters_version,
        session_closes_at=result.session_closes_at,
        inputs=ExecutionInputsResponse(
            price=result.market.price,
            spread_bps=without_trailing_zeros(result.parameters.spread_bps),
            commission_bps=without_trailing_zeros(result.parameters.commission_bps),
            annual_volatility=without_trailing_zeros(result.market.annual_volatility),
            average_daily_volume=without_trailing_zeros(result.market.average_daily_volume),
            is_session_open=result.market.is_session_open,
        ),
    )


class ExecutionParametersValues(CamelModel):
    """Paramètres d'une classe d'actif, avec leurs bornes (ADM-06)."""

    spread_bps: Annotated[Decimal, Field(ge=0, le=500, decimal_places=4)] = Field(
        description="Fourchette complète acheteur / vendeur, en points de base", examples=["5"]
    )
    commission_bps: Annotated[Decimal, Field(ge=0, le=200, decimal_places=4)] = Field(
        description="Frais de courtage, en points de base du montant échangé", examples=["10"]
    )
    impact_coefficient: Annotated[Decimal, Field(ge=0, le=5, decimal_places=4)] = Field(
        description="Coefficient k de l'impact de marché", examples=["0.5"]
    )
    max_participation: Annotated[Decimal, Field(gt=0, le=1, decimal_places=4)] = Field(
        description="Part du volume quotidien moyen exécutable en un passage", examples=["0.05"]
    )
    default_annual_volatility: Annotated[Decimal, Field(ge=0, le=3, decimal_places=4)] = Field(
        description="Volatilité annuelle prise si l'instrument n'a pas la sienne", examples=["0.25"]
    )
    default_daily_volume: Annotated[Decimal, Field(gt=0, le=Decimal("1e15"), decimal_places=4)] = (
        Field(
            description="Volume quotidien moyen pris si l'instrument n'a pas le sien",
            examples=["1000000"],
        )
    )

    def to_parameters(self) -> ExecutionParameters:
        return ExecutionParameters(
            spread_bps=self.spread_bps,
            commission_bps=self.commission_bps,
            impact_coefficient=self.impact_coefficient,
            max_participation=self.max_participation,
            default_annual_volatility=self.default_annual_volatility,
            default_daily_volume=self.default_daily_volume,
        )


class ExecutionParametersUpdate(ExecutionParametersValues):
    version: int = Field(description="Version lue : refus (409) si elle a changé depuis")


class ExecutionParametersDefaults(CamelModel):
    """Valeurs du modèle d'exécution, rétablies par « Réinitialiser » (ADR-022 D11)."""

    spread_bps: DecimalText
    commission_bps: DecimalText
    impact_coefficient: DecimalText
    max_participation: DecimalText
    default_annual_volatility: DecimalText
    default_daily_volume: DecimalText


class ExecutionParametersResponse(CamelModel):
    asset_class: ExecutionAssetClass
    spread_bps: DecimalText
    commission_bps: DecimalText
    impact_coefficient: DecimalText
    max_participation: DecimalText
    default_annual_volatility: DecimalText
    default_daily_volume: DecimalText
    defaults: ExecutionParametersDefaults = Field(
        description="Valeurs par défaut du modèle d'exécution (DEFAULT_PARAMETERS)"
    )
    version: int
    updated_at: datetime


class ExecutionModelResponse(CamelModel):
    model_version: str = Field(description="Version des règles de calcul", examples=["1.0.0"])
    asset_classes: list[ExecutionParametersResponse]


def to_parameters_defaults(asset_class: AssetClass) -> ExecutionParametersDefaults:
    values = DEFAULT_PARAMETERS[asset_class]
    return ExecutionParametersDefaults(
        spread_bps=without_trailing_zeros(values.spread_bps),
        commission_bps=without_trailing_zeros(values.commission_bps),
        impact_coefficient=without_trailing_zeros(values.impact_coefficient),
        max_participation=without_trailing_zeros(values.max_participation),
        default_annual_volatility=without_trailing_zeros(values.default_annual_volatility),
        default_daily_volume=without_trailing_zeros(values.default_daily_volume),
    )


def to_parameters_response(view: ExecutionParametersView) -> ExecutionParametersResponse:
    values = view.parameters
    return ExecutionParametersResponse(
        asset_class=ExecutionAssetClass(view.asset_class.value),
        spread_bps=without_trailing_zeros(values.spread_bps),
        commission_bps=without_trailing_zeros(values.commission_bps),
        impact_coefficient=without_trailing_zeros(values.impact_coefficient),
        max_participation=without_trailing_zeros(values.max_participation),
        default_annual_volatility=without_trailing_zeros(values.default_annual_volatility),
        default_daily_volume=without_trailing_zeros(values.default_daily_volume),
        defaults=to_parameters_defaults(view.asset_class),
        version=view.version,
        updated_at=view.updated_at,
    )
