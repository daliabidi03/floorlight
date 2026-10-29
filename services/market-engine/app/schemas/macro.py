"""Schéma de `GET /macro-indicators` : derniers chiffres macroéconomiques et leurs sources."""

from datetime import date

from pydantic import Field

from app.domain.macro import (
    ZONE_CURRENCY,
    Frequency,
    MacroIndicatorKind,
    MacroObservation,
    MacroReading,
    Zone,
)
from app.schemas.candles import DataSourceResponse, to_source_response
from app.schemas.catalogue import CamelModel
from app.services.macro_service import MacroOverview


class MacroFigureResponse(CamelModel):
    period: str = Field(
        description="Période publiée : mois (2026-09), trimestre (2026-Q2) ou année (2025)",
        examples=["2026-09"],
    )
    period_end: date = Field(description="Dernier jour de la période")
    value: float = Field(
        description="Taux décimal : 0.03875 = 3,875 % (docs/formules.md, conventions)",
        examples=[0.03875],
    )
    source: str = Field(description="Code de la source de ce chiffre", examples=["NY_FED_RATES"])
    observed_on: date | None = Field(
        description="Mois en cours lu chaque jour : jour du dernier chiffre connu ; vide sinon",
        examples=["2026-10-27"],
    )
    source_updated_on: date | None = Field(
        description="Date de mise à jour annoncée par la source (INS, Banque mondiale)",
        examples=["2026-10-05"],
    )


class MacroIndicatorResponse(CamelModel):
    zone: Zone = Field(description="Zone économique : US, EA (zone euro), GB, JP, CH, TN (Tunisie)")
    currency: str = Field(description="Devise de la zone", examples=["USD"])
    kind: MacroIndicatorKind
    frequency: Frequency = Field(description="M : mensuel, Q : trimestriel, A : annuel")
    latest: MacroFigureResponse = Field(description="Dernier chiffre publié")
    previous: MacroFigureResponse | None = Field(description="Chiffre de la période précédente")
    change: float | None = Field(
        description="Écart avec le chiffre précédent, décimal (F-MAC-01) : 0.0025 = +0,25 point",
        examples=[0.0025],
    )
    source: str = Field(
        description="Code de la source (voir `sources`)", examples=["BIS_STATISTICS"]
    )


class MacroIndicatorsResponse(CamelModel):
    indicators: list[MacroIndicatorResponse] = Field(
        description="Une ligne par zone et indicateur, dans l'ordre des zones puis des indicateurs"
    )
    sources: list[DataSourceResponse] = Field(
        description="Sources citées, avec leur licence et leur date de récupération"
    )


def to_macro_indicators_response(overview: MacroOverview) -> MacroIndicatorsResponse:
    return MacroIndicatorsResponse(
        indicators=[to_macro_indicator(reading) for reading in overview.readings],
        sources=[to_source_response(source) for source in overview.sources],
    )


def to_macro_indicator(reading: MacroReading) -> MacroIndicatorResponse:
    latest = reading.latest
    return MacroIndicatorResponse(
        zone=latest.zone,
        currency=ZONE_CURRENCY[latest.zone],
        kind=latest.kind,
        frequency=latest.frequency,
        latest=_to_figure(latest),
        previous=None if reading.previous is None else _to_figure(reading.previous),
        change=reading.change,
        source=latest.source,
    )


def _to_figure(observation: MacroObservation) -> MacroFigureResponse:
    return MacroFigureResponse(
        period=observation.period,
        period_end=observation.period_end,
        value=observation.value,
        source=observation.source,
        observed_on=observation.observed_on,
        source_updated_on=observation.source_updated_on,
    )
