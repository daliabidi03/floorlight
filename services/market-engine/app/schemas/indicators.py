"""Schéma de `GET /instruments/{symbol}/indicators` : courbes des indicateurs techniques."""

from datetime import datetime

from pydantic import Field

from app.domain.candles import Timeframe
from app.domain.indicator_specs import IndicatorKind, IndicatorPane
from app.schemas.catalogue import CamelModel
from app.services.indicator_service import IndicatorView


class IndicatorPoint(CamelModel):
    time: datetime = Field(description="Début de la bougie (UTC), comme dans `/candles`")
    value: float = Field(
        description="Valeur de l'indicateur (unité du prix, ou 0 à 100 pour le RSI)"
    )


class IndicatorLineResponse(CamelModel):
    key: str = Field(examples=["sma"], description="Courbe : sma, ema, upper, middle, lower…")
    label: str = Field(examples=["SMA 20"])
    points: list[IndicatorPoint] = Field(description="Seulement là où l'indicateur est défini")


class IndicatorResponse(CamelModel):
    spec: str = Field(examples=["MACD:12:26:9"], description="Indicateur et paramètres")
    kind: IndicatorKind
    pane: IndicatorPane = Field(description="PRICE : sur les prix ; OWN : panneau à part")
    lines: list[IndicatorLineResponse]


class IndicatorsResponse(CamelModel):
    symbol: str = Field(examples=["KO"])
    timeframe: Timeframe
    indicators: list[IndicatorResponse] = Field(description="Dans l'ordre demandé")


def to_indicators_response(
    symbol: str, timeframe: Timeframe, views: list[IndicatorView]
) -> IndicatorsResponse:
    return IndicatorsResponse(
        symbol=symbol,
        timeframe=timeframe,
        indicators=[
            IndicatorResponse(
                spec=view.spec.text,
                kind=view.spec.kind,
                pane=view.spec.pane,
                lines=[
                    IndicatorLineResponse(
                        key=line.key,
                        label=line.label,
                        points=[
                            IndicatorPoint(time=time, value=value) for time, value in line.points
                        ],
                    )
                    for line in view.lines
                ],
            )
            for view in views
        ],
    )
