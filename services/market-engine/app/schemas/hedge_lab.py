"""Schémas du laboratoire de la couverture (FOR-04 ; ADR-024 D3)."""

from datetime import date
from decimal import Decimal

from pydantic import Field

from app.domain.instrument import SYMBOL_PATTERN
from app.schemas.candles import DataSourceResponse, to_source_response
from app.schemas.catalogue import CamelModel
from app.services.hedge_lab_service import (
    MAX_EXPOSURE_VALUE,
    MIN_EXPOSURE_VALUE,
    HedgeLabRequest,
    HedgeLabResult,
)

# Ratios au millionième, courbes au centime : l'écran n'en montre pas plus
RATIO_DIGITS = 6
CURVE_DIGITS = 2


class HedgeRequest(CamelModel):
    exposure_symbol: str = Field(pattern=SYMBOL_PATTERN.pattern, examples=["KO"])
    hedge_symbol: str = Field(pattern=SYMBOL_PATTERN.pattern, examples=["PEP"])
    exposure_value: Decimal = Field(
        ge=MIN_EXPOSURE_VALUE,
        le=MAX_EXPOSURE_VALUE,
        decimal_places=2,
        description="Valeur de la position à couvrir, dans la devise des deux instruments",
        examples=["10000"],
    )

    def to_request(self) -> HedgeLabRequest:
        return HedgeLabRequest(self.exposure_symbol, self.hedge_symbol, self.exposure_value)


class HedgedInstrumentResponse(CamelModel):
    symbol: str
    name: str


class HedgeMeasuresResponse(CamelModel):
    """Une ligne du tableau de vérification : la position seule, ou couverte."""

    volatility: float = Field(
        description="Volatilité annualisée des variations journalières, en part de la valeur"
    )
    worst_day: Decimal = Field(description="Pire variation d'une journée (négative : une perte)")
    pnl: Decimal = Field(description="Gain ou perte sur la période de vérification")


class HedgeCurvePointResponse(CamelModel):
    day: date
    unhedged: float = Field(description="Valeur de la position seule")
    hedged: float = Field(description="Valeur de la position couverte")


class HedgeEvaluationResponse(CamelModel):
    currency: str
    exposure: HedgedInstrumentResponse
    hedge: HedgedInstrumentResponse
    exposure_value: Decimal
    estimation_first_day: date
    hedge_day: date = Field(description="Fin de l'estimation, jour où la couverture est posée")
    verification_last_day: date
    returns_per_half: int = Field(description="Rendements journaliers de chaque moitié")
    hedge_ratio: float = Field(description="Ratio de couverture de variance minimale h*")
    correlation: float = Field(description="Corrélation des rendements pendant l'estimation")
    in_sample_effectiveness: float = Field(
        description="Part de la variance supprimée pendant l'estimation : corrélation au carré"
    )
    units: int = Field(description="Unités à vendre (négatif : à acheter) le jour de la couverture")
    hedge_price: Decimal = Field(description="Cours de l'instrument de couverture ce jour-là")
    hedge_notional: Decimal = Field(description="Montant de la couverture : unités x cours")
    variance_reduction: float = Field(
        description="1 - variance couverte / variance seule, sur la vérification (négatif : la "
        "couverture a ajouté du risque)"
    )
    unhedged: HedgeMeasuresResponse
    hedged: HedgeMeasuresResponse
    curve: list[HedgeCurvePointResponse] = Field(description="Chaque séance de la vérification")
    sources: list[DataSourceResponse]
    is_synthetic: bool = Field(description="Vrai si une séance de l'historique est synthétique")


def _cents(value: float) -> Decimal:
    return Decimal(str(round(value, CURVE_DIGITS)))


def to_hedge_response(result: HedgeLabResult) -> HedgeEvaluationResponse:
    verification = result.verification
    return HedgeEvaluationResponse(
        currency=result.exposure.currency,
        exposure=HedgedInstrumentResponse(symbol=result.exposure.symbol, name=result.exposure.name),
        hedge=HedgedInstrumentResponse(symbol=result.hedge.symbol, name=result.hedge.name),
        exposure_value=result.exposure_value,
        estimation_first_day=result.estimation_first_day,
        hedge_day=result.hedge_day,
        verification_last_day=result.verification_last_day,
        returns_per_half=result.returns_per_half,
        hedge_ratio=round(result.estimate.ratio, RATIO_DIGITS),
        correlation=round(result.estimate.correlation, RATIO_DIGITS),
        in_sample_effectiveness=round(result.estimate.in_sample_effectiveness, RATIO_DIGITS),
        units=result.units,
        hedge_price=result.hedge_price,
        hedge_notional=result.hedge_notional,
        variance_reduction=round(verification.variance_reduction, RATIO_DIGITS),
        unhedged=HedgeMeasuresResponse(
            volatility=round(verification.unhedged_volatility, RATIO_DIGITS),
            worst_day=_cents(verification.unhedged_worst_day),
            pnl=result.unhedged_pnl,
        ),
        hedged=HedgeMeasuresResponse(
            volatility=round(verification.hedged_volatility, RATIO_DIGITS),
            worst_day=_cents(verification.hedged_worst_day),
            pnl=result.hedged_pnl,
        ),
        curve=[
            HedgeCurvePointResponse(
                day=point.day,
                unhedged=round(point.unhedged, CURVE_DIGITS),
                hedged=round(point.hedged, CURVE_DIGITS),
            )
            for point in result.curve
        ],
        sources=[to_source_response(source) for source in result.sources],
        is_synthetic=result.is_synthetic,
    )
