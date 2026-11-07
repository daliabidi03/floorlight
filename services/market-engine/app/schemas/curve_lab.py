"""Les échanges du laboratoire de courbe (EXT-06)."""

from datetime import date
from typing import Literal

from pydantic import Field

from app.domain.curve_lab import NelsonSiegelCurve, VasicekCurve
from app.schemas.catalogue import CamelModel
from app.services.curve_lab_service import LabStart

MIN_RATE = -0.05
MAX_RATE = 0.30
MAX_SPREAD_BPS = 2_000
NOTICE = (
    "Un prix de laboratoire est le résultat de vos hypothèses : ce n'est ni un cours, ni une "
    "prévision."
)


class NelsonSiegelBody(CamelModel):
    level: float = Field(ge=MIN_RATE, le=MAX_RATE)
    slope: float = Field(ge=-0.2, le=0.2)
    curvature: float = Field(ge=-0.2, le=0.2)
    decay_time: float = Field(gt=0, le=30)


class VasicekBody(CamelModel):
    speed: float = Field(gt=0, le=5)
    long_run: float = Field(ge=MIN_RATE, le=MAX_RATE)
    volatility: float = Field(ge=0, le=0.1)
    short_rate: float = Field(ge=MIN_RATE, le=MAX_RATE)


class CurveLabRequest(CamelModel):
    model: Literal["NELSON_SIEGEL", "VASICEK"]
    nelson_siegel: NelsonSiegelBody
    vasicek: VasicekBody
    credit_spread_bps: int = Field(ge=0, le=MAX_SPREAD_BPS)


class CurveLabStartResponse(CamelModel):
    settlement: date
    credit_spread_bps: int
    curve_day: date | None = Field(default=None, description="La date de la courbe officielle")
    curve_code: str | None = Field(default=None, description="La courbe officielle de départ")
    nelson_siegel: NelsonSiegelBody
    vasicek: VasicekBody
    notice: str = NOTICE


class CurveLabPricingResponse(CamelModel):
    maturities: list[float]
    rates: list[float] = Field(description="Taux zéro-coupon du modèle, en fraction")
    official_rates: list[float] = Field(description="Les mêmes, sur la courbe de départ")
    clean_price: float
    start_price: float = Field(description="Le prix avec les réglages de départ")
    yield_to_maturity: float


def nelson_siegel_body(curve: NelsonSiegelCurve) -> NelsonSiegelBody:
    return NelsonSiegelBody(
        level=curve.level,
        slope=curve.slope,
        curvature=curve.curvature,
        decay_time=curve.decay_time,
    )


def vasicek_body(curve: VasicekCurve) -> VasicekBody:
    return VasicekBody(
        speed=curve.speed,
        long_run=curve.long_run,
        volatility=curve.volatility,
        short_rate=curve.short_rate,
    )


def to_start_response(start: LabStart) -> CurveLabStartResponse:
    return CurveLabStartResponse(
        settlement=start.settlement,
        credit_spread_bps=start.credit_spread_bps,
        curve_day=start.curve_day,
        curve_code=start.curve_code,
        nelson_siegel=nelson_siegel_body(start.nelson_siegel),
        vasicek=vasicek_body(start.vasicek),
    )
