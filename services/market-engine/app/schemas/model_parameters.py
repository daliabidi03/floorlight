"""Schémas des paramètres des modèles de prix (ADM-06, ADR-007 D18)."""

from datetime import datetime
from typing import Self

from pydantic import Field, model_validator

from app.domain.instrument import AssetClass
from app.domain.model_parameters import PARAMETER_LIMITS, ParameterName, SimulationModel
from app.schemas.catalogue import CamelModel
from app.services.model_parameters_service import (
    CurveParameters,
    InstrumentParameters,
    ParametersView,
)


class ParameterValue(CamelModel):
    name: ParameterName
    value: float = Field(
        description="Décimale et par an pour les taux et volatilités (0.19 = 19 %/an) ; "
        "dans la devise de cotation pour un prix d'équilibre",
        examples=[0.19],
    )


class ParameterLimitsResponse(CamelModel):
    name: ParameterName
    minimum: float
    maximum: float


class InstrumentParametersResponse(CamelModel):
    symbol: str
    name: str
    asset_class: AssetClass
    currency: str = Field(description="Devise de cotation (celle du prix d'équilibre)")
    model: SimulationModel = Field(
        description="Modèle de prix, fixe : seuls ses paramètres changent"
    )
    parameters: list[ParameterValue] = Field(
        description="Paramètres réglables du modèle (aucun pour une obligation : sa courbe)"
    )
    defaults: list[ParameterValue] = Field(
        description="Valeurs par défaut, reçues à la création : « Réinitialiser » les rétablit"
    )
    version: int = Field(description="À renvoyer avec une modification (contrôle des conflits)")
    updated_at: datetime


class CurveParametersResponse(CamelModel):
    currency: str = Field(examples=["USD"])
    parameters: list[ParameterValue] = Field(
        description="Vitesse de retour et volatilités des facteurs de Nelson-Siegel (Vasicek)"
    )
    defaults: list[ParameterValue] = Field(description="Valeurs par défaut de la courbe")
    version: int
    updated_at: datetime


class ModelParametersResponse(CamelModel):
    instruments: list[InstrumentParametersResponse]
    curves: list[CurveParametersResponse]
    limits: list[ParameterLimitsResponse] = Field(description="Bornes de chaque paramètre")


class ParametersUpdate(CamelModel):
    parameters: list[ParameterValue] = Field(description="Tous les paramètres du modèle")
    version: int = Field(ge=1, description="Version lue : 409 si les paramètres ont changé depuis")

    @model_validator(mode="after")
    def each_parameter_once(self) -> Self:
        names = [parameter.name for parameter in self.parameters]
        if len(names) != len(set(names)):
            raise ValueError("chaque paramètre ne figure qu'une fois")
        return self

    def values(self) -> dict[ParameterName, float]:
        return {parameter.name: parameter.value for parameter in self.parameters}


def _values(values: dict[ParameterName, float]) -> list[ParameterValue]:
    return [ParameterValue(name=name, value=value) for name, value in values.items()]


def to_instrument_response(item: InstrumentParameters) -> InstrumentParametersResponse:
    return InstrumentParametersResponse(
        symbol=item.symbol,
        name=item.name,
        asset_class=item.asset_class,
        currency=item.currency,
        model=item.model,
        parameters=_values(dict(item.values)),
        defaults=_values(dict(item.defaults)),
        version=item.version,
        updated_at=item.updated_at,
    )


def to_curve_response(item: CurveParameters) -> CurveParametersResponse:
    return CurveParametersResponse(
        currency=item.currency,
        parameters=_values(dict(item.values)),
        defaults=_values(dict(item.defaults)),
        version=item.version,
        updated_at=item.updated_at,
    )


def to_model_parameters_response(view: ParametersView) -> ModelParametersResponse:
    return ModelParametersResponse(
        instruments=[to_instrument_response(item) for item in view.instruments],
        curves=[to_curve_response(item) for item in view.curves],
        limits=[
            ParameterLimitsResponse(name=name, minimum=limits.minimum, maximum=limits.maximum)
            for name, limits in PARAMETER_LIMITS.items()
        ],
    )
