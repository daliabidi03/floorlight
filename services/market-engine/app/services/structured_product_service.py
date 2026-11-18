"""Valoriser un produit structuré simple, sur une vraie action du catalogue (EXT-145, ADR-090).

Le cours, la volatilité historique et le taux directeur viennent du laboratoire des options, avec
leur origine (cotation, historique, publication) : rien n'est saisi en silence. Rien n'est
enregistré : la valorisation répond tout de suite.
"""

from dataclasses import dataclass

from app.domain.instrument import Instrument
from app.domain.options.black_scholes import DAYS_PER_YEAR, MarketInputs
from app.domain.options.structured_products import (
    StructuredKind,
    StructuredValuation,
    capital_protected,
    reverse_convertible,
)
from app.services.option_lab_service import (
    OptionLabService,
    RateUsed,
    SpotUsed,
    VolatilityUsed,
)


@dataclass(frozen=True, slots=True)
class StructuredRequest:
    kind: StructuredKind
    symbol: str
    days: int
    notional: float
    issuer_margin: float
    volatility: float | None = None
    annual_rate: float | None = None


@dataclass(frozen=True, slots=True)
class StructuredResult:
    instrument: Instrument
    days: int
    spot: SpotUsed
    volatility: VolatilityUsed
    rate: RateUsed
    valuation: StructuredValuation


class StructuredProductService:
    def __init__(self, option_lab: OptionLabService) -> None:
        self.option_lab = option_lab

    def value(self, request: StructuredRequest) -> StructuredResult:
        instrument, spot, volatility, rate = self.option_lab.market_of(
            request.symbol, request.volatility, request.annual_rate
        )
        market = MarketInputs(
            spot=float(spot.value),
            years=request.days / DAYS_PER_YEAR,
            rate=rate.continuous,
            volatility=volatility.value,
        )
        build = (
            capital_protected
            if request.kind is StructuredKind.CAPITAL_PROTECTED
            else reverse_convertible
        )
        return StructuredResult(
            instrument=instrument,
            days=request.days,
            spot=spot,
            volatility=volatility,
            rate=rate,
            valuation=build(request.notional, market, request.issuer_margin),
        )
