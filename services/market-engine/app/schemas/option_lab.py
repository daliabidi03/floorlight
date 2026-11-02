"""Schémas du laboratoire des stratégies d'options (FOR-04 ; ADR-024 D2)."""

from datetime import date, datetime
from decimal import Decimal
from typing import Annotated

from pydantic import Field

from app.domain.instrument import SYMBOL_PATTERN
from app.domain.macro import Zone
from app.domain.options.black_scholes import DAYS_PER_YEAR, Greeks
from app.domain.options.strategies import (
    MAX_MONEYNESS,
    MIN_MONEYNESS,
    LegKind,
    Side,
    StrategyKind,
    StrategyShape,
)
from app.domain.quote import DataSource as QuoteSource
from app.schemas.candles import DataSourceResponse, to_source_response
from app.schemas.catalogue import CamelModel
from app.services.option_lab_service import (
    MAX_DAYS,
    MAX_QUANTITY,
    MAX_RATE,
    MAX_VOLATILITY,
    MIN_DAYS,
    MIN_QUANTITY,
    MIN_RATE,
    MIN_VOLATILITY,
    OptionLabRequest,
    OptionLabResult,
    RateUsed,
    SpotOrigin,
    SpotUsed,
    VolatilityUsed,
)

# Sensibilités et durée au millionième, courbes au centième : l'écran n'en montre pas plus
GREEK_DIGITS = 6
CURVE_DIGITS = 2
DEFAULT_QUANTITY = 100

Moneyness = Annotated[float, Field(ge=MIN_MONEYNESS, le=MAX_MONEYNESS)]


class OptionStrategyShapeResponse(CamelModel):
    kind: StrategyKind
    name: str = Field(examples=["Call couvert"])
    summary: str = Field(description="Ce que vise la stratégie, en une phrase")
    default_moneyness: list[float] = Field(
        description="Prix d'exercice par défaut, en part du cours, du plus bas au plus haut",
        examples=[[1.05]],
    )


class OptionStrategyRequest(CamelModel):
    symbol: str = Field(pattern=SYMBOL_PATTERN.pattern, examples=["KO"])
    strategy: StrategyKind
    moneyness: list[Moneyness] = Field(
        min_length=1,
        max_length=2,
        description="Prix d'exercice en part du cours (1.05 = 105 %), du plus bas au plus haut",
        examples=[[1.05]],
    )
    days: int = Field(
        ge=MIN_DAYS, le=MAX_DAYS, description="Jours calendaires jusqu'à l'échéance", examples=[90]
    )
    quantity: int = Field(
        default=DEFAULT_QUANTITY,
        ge=MIN_QUANTITY,
        le=MAX_QUANTITY,
        description="Actions concernées : une option porte sur une action (un contrat sur 100)",
    )
    volatility: float | None = Field(
        default=None,
        ge=MIN_VOLATILITY,
        le=MAX_VOLATILITY,
        description="Remplace la volatilité historique (0.25 = 25 % par an)",
    )
    annual_rate: float | None = Field(
        default=None,
        ge=MIN_RATE,
        le=MAX_RATE,
        description="Remplace le taux directeur de la devise (0.04 = 4 % par an)",
    )

    def to_request(self) -> OptionLabRequest:
        return OptionLabRequest(
            symbol=self.symbol,
            strategy=self.strategy,
            moneyness=tuple(self.moneyness),
            days=self.days,
            quantity=self.quantity,
            volatility=self.volatility,
            annual_rate=self.annual_rate,
        )


class SpotUsedResponse(CamelModel):
    value: Decimal = Field(examples=["70.13"])
    origin: SpotOrigin
    quote_source: QuoteSource | None = Field(
        description="Origine de la cotation (badge) ; vide pour une clôture de l'historique"
    )
    at: datetime


class VolatilityUsedResponse(CamelModel):
    value: float = Field(description="Volatilité donnée au modèle (0.18 = 18 % par an)")
    is_entered: bool = Field(description="Vrai : saisie par l'utilisateur")
    historical: float | None = Field(
        description="Volatilité historique de la dernière année ; vide si trop peu de séances"
    )
    returns_count: int
    first_day: date | None
    last_day: date | None
    sources: list[DataSourceResponse]
    is_synthetic: bool = Field(description="Vrai si une séance de l'historique est synthétique")


class RateUsedResponse(CamelModel):
    annual: float = Field(description="Taux annuel donné au modèle (0.0375 = 3,75 %)")
    continuous: float = Field(description="Le même en taux continu, ln(1 + taux annuel)")
    is_entered: bool
    published: float | None = Field(description="Taux directeur publié de la devise")
    zone: Zone | None
    period: str | None = Field(examples=["2026-09"])
    sources: list[DataSourceResponse]


class GreeksResponse(CamelModel):
    delta: float = Field(description="Variation de valeur pour +1 sur le cours")
    gamma: float = Field(description="Variation du delta pour +1 sur le cours")
    vega: float = Field(description="Variation de valeur pour +1 point de volatilité")
    theta: float = Field(description="Variation de valeur en un jour calendaire")
    rho: float = Field(description="Variation de valeur pour +1 point de taux")


class OptionLegResponse(CamelModel):
    kind: LegKind
    side: Side
    strike: Decimal | None = Field(description="Prix d'exercice ; vide pour l'action")
    price: Decimal = Field(description="Prime de Black-Scholes (ou cours de l'action), par action")
    greeks: GreeksResponse = Field(
        description="Sensibilités de la jambe dans la position, par action (une vente les inverse)"
    )


class PayoffPointResponse(CamelModel):
    price: float = Field(description="Cours du sous-jacent")
    at_expiry: float = Field(description="Gain ou perte de la position à l'échéance")
    today: float = Field(description="Gain ou perte si ce cours arrivait aujourd'hui")


class OptionStrategyEvaluationResponse(CamelModel):
    symbol: str
    name: str
    currency: str
    strategy: OptionStrategyShapeResponse
    days: int
    years: float = Field(description="Durée donnée au modèle, en années : jours / 365")
    quantity: int
    spot: SpotUsedResponse
    volatility: VolatilityUsedResponse
    rate: RateUsedResponse
    legs: list[OptionLegResponse]
    setup_cost: Decimal = Field(
        description="Coût de mise en place de la position : positif, payé ; négatif, encaissé"
    )
    greeks: GreeksResponse = Field(description="Sensibilités de toute la position")
    delta_hedge_shares: int = Field(
        description="Actions à acheter (positif) ou à vendre (négatif) pour un delta nul"
    )
    breakevens: list[Decimal] = Field(description="Cours à l'échéance où le gain est nul")
    max_gain: Decimal | None = Field(description="Gain maximal à l'échéance ; vide : sans limite")
    max_loss: Decimal | None = Field(
        description="Perte maximale à l'échéance (positive) ; vide : sans limite"
    )
    curve: list[PayoffPointResponse] = Field(description="Du cours le plus bas au plus haut")


def to_shape_response(shape: StrategyShape) -> OptionStrategyShapeResponse:
    return OptionStrategyShapeResponse(
        kind=shape.kind,
        name=shape.name,
        summary=shape.summary,
        default_moneyness=list(shape.default_moneyness),
    )


def _greeks(greeks: Greeks) -> GreeksResponse:
    return GreeksResponse(
        delta=round(greeks.delta, GREEK_DIGITS),
        gamma=round(greeks.gamma, GREEK_DIGITS),
        vega=round(greeks.vega, GREEK_DIGITS),
        theta=round(greeks.theta, GREEK_DIGITS),
        rho=round(greeks.rho, GREEK_DIGITS),
    )


def _spot(spot: SpotUsed) -> SpotUsedResponse:
    return SpotUsedResponse(
        value=spot.value, origin=spot.origin, quote_source=spot.quote_source, at=spot.at
    )


def _volatility(volatility: VolatilityUsed) -> VolatilityUsedResponse:
    return VolatilityUsedResponse(
        value=volatility.value,
        is_entered=volatility.is_entered,
        historical=volatility.historical,
        returns_count=volatility.returns_count,
        first_day=volatility.first_day,
        last_day=volatility.last_day,
        sources=[to_source_response(source) for source in volatility.sources],
        is_synthetic=volatility.is_synthetic,
    )


def _rate(rate: RateUsed) -> RateUsedResponse:
    return RateUsedResponse(
        annual=rate.annual,
        continuous=rate.continuous,
        is_entered=rate.is_entered,
        published=rate.published,
        zone=rate.zone,
        period=rate.period,
        sources=[to_source_response(source) for source in rate.sources],
    )


def to_evaluation_response(result: OptionLabResult) -> OptionStrategyEvaluationResponse:
    return OptionStrategyEvaluationResponse(
        symbol=result.instrument.symbol,
        name=result.instrument.name,
        currency=result.instrument.currency,
        strategy=to_shape_response(result.strategy),
        days=result.days,
        years=round(result.days / DAYS_PER_YEAR, GREEK_DIGITS),
        quantity=result.quantity,
        spot=_spot(result.spot),
        volatility=_volatility(result.volatility),
        rate=_rate(result.rate),
        legs=[
            OptionLegResponse(
                kind=LegKind(leg.kind),
                side=Side(leg.side),
                strike=leg.strike,
                price=leg.price,
                greeks=_greeks(leg.greeks),
            )
            for leg in result.legs
        ],
        setup_cost=result.setup_cost,
        greeks=_greeks(result.greeks),
        delta_hedge_shares=result.delta_hedge_shares,
        breakevens=list(result.breakevens),
        max_gain=result.max_gain,
        max_loss=result.max_loss,
        curve=[
            PayoffPointResponse(
                price=round(point.price, CURVE_DIGITS),
                at_expiry=round(point.at_expiry, CURVE_DIGITS),
                today=round(point.today, CURVE_DIGITS),
            )
            for point in result.curve
        ],
    )
