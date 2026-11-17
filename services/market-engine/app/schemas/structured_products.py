"""Contrats des produits structurés (EXT-145, ADR-090)."""

from pydantic import Field

from app.domain.options.structured_products import StructuredKind
from app.schemas.catalogue import CamelModel
from app.schemas.option_lab import (
    RateUsedResponse,
    SpotUsedResponse,
    VolatilityUsedResponse,
    _rate,
    _spot,
    _volatility,
)
from app.services.structured_product_service import StructuredRequest, StructuredResult

MIN_DAYS = 30
MAX_DAYS = 1_825
MAX_NOTIONAL = 1_000_000.0


class StructuredValuationRequest(CamelModel):
    kind: StructuredKind
    symbol: str = Field(pattern=r"^[A-Z0-9.\-]{1,20}$", examples=["KO"])
    days: int = Field(ge=MIN_DAYS, le=MAX_DAYS, description="Jours jusqu'à l'échéance")
    notional: float = Field(default=1_000.0, gt=0, le=MAX_NOTIONAL)
    issuer_margin: float = Field(
        default=0.0, ge=0, description="Ce que l'émetteur garde, en devise, sur le nominal"
    )
    volatility: float | None = Field(default=None, ge=0.01, le=2.0)
    annual_rate: float | None = Field(default=None, ge=-0.05, le=0.5)

    def to_request(self) -> StructuredRequest:
        return StructuredRequest(
            kind=self.kind,
            symbol=self.symbol,
            days=self.days,
            notional=self.notional,
            issuer_margin=self.issuer_margin,
            volatility=self.volatility,
            annual_rate=self.annual_rate,
        )


class StructuredPayoffResponse(CamelModel):
    move: float = Field(description="Variation du sous-jacent à l'échéance (-0.2 = -20 %)")
    product: float = Field(description="Ce que rend le produit, en devise")
    underlying: float = Field(description="Ce que vaudrait le nominal placé dans l'action")


class StructuredValuationResponse(CamelModel):
    kind: StructuredKind
    symbol: str
    name: str
    currency: str
    days: int
    spot: SpotUsedResponse
    volatility: VolatilityUsedResponse
    rate: RateUsedResponse
    notional: float
    bond_price: float = Field(description="Obligation zéro-coupon qui rend le nominal, aujourd'hui")
    option_price: float = Field(description="Prix de Black-Scholes d'une option (par action)")
    options_count: float = Field(description="Options achetées (capital garanti) ou vendues")
    issuer_margin: float
    participation: float | None = Field(description="Capital garanti : part de la hausse rendue")
    coupon: float | None = Field(description="Reverse convertible : coupon total, en devise")
    payoff: list[StructuredPayoffResponse]


def to_structured_response(result: StructuredResult) -> StructuredValuationResponse:
    valuation = result.valuation
    return StructuredValuationResponse(
        kind=valuation.kind,
        symbol=result.instrument.symbol,
        name=result.instrument.name,
        currency=result.instrument.currency,
        days=result.days,
        spot=_spot(result.spot),
        volatility=_volatility(result.volatility),
        rate=_rate(result.rate),
        notional=valuation.notional,
        bond_price=valuation.bond_price,
        option_price=valuation.option_price,
        options_count=valuation.options_count,
        issuer_margin=valuation.issuer_margin,
        participation=valuation.participation,
        coupon=valuation.coupon,
        payoff=[
            StructuredPayoffResponse(
                move=point.move, product=point.product, underlying=point.underlying
            )
            for point in valuation.payoff
        ],
    )
