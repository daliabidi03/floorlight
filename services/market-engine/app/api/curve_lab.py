"""Routes du laboratoire de courbe (EXT-06, ADR-040 D10)."""

from fastapi import APIRouter, Depends

from app.api.dependencies import CurveLab
from app.api.problems import NOT_FOUND_RESPONSES, VALIDATION_RESPONSES
from app.core.config import API_PREFIX
from app.domain.curve_lab import MATURITIES, NelsonSiegelCurve, VasicekCurve
from app.schemas.curve_lab import (
    CurveLabPricingResponse,
    CurveLabRequest,
    CurveLabStartResponse,
    to_start_response,
)
from floorlight_auth import PERMISSION_RESPONSES, require_permission

router = APIRouter(
    prefix=f"{API_PREFIX}/instruments",
    tags=["Marché"],
    dependencies=[Depends(require_permission("market:read"))],
    responses=PERMISSION_RESPONSES,
)


@router.get(
    "/{symbol}/curve-lab",
    operation_id="getCurveLab",
    summary="Les réglages de départ du laboratoire de courbe d'une obligation",
    response_model=CurveLabStartResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES},
)
def get_curve_lab(symbol: str, lab: CurveLab) -> CurveLabStartResponse:
    return to_start_response(lab.start(symbol))


@router.post(
    "/{symbol}/curve-lab",
    operation_id="priceOnCurveLab",
    summary="Pricer l'obligation sur la courbe réglée",
    response_model=CurveLabPricingResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES},
)
def price_on_curve_lab(
    symbol: str, request: CurveLabRequest, lab: CurveLab
) -> CurveLabPricingResponse:
    parameters = request.nelson_siegel
    curve = (
        NelsonSiegelCurve(
            parameters.level, parameters.slope, parameters.curvature, parameters.decay_time
        ).zero_rate
        if request.model == "NELSON_SIEGEL"
        else VasicekCurve(
            request.vasicek.speed,
            request.vasicek.long_run,
            request.vasicek.volatility,
            request.vasicek.short_rate,
        ).zero_rate
    )
    start, rates, price, annual_yield = lab.price(symbol, curve, request.credit_spread_bps)
    _, _, start_price, _ = lab.price(symbol, start.nelson_siegel.zero_rate, start.credit_spread_bps)
    return CurveLabPricingResponse(
        maturities=list(MATURITIES),
        rates=list(rates),
        official_rates=[start.nelson_siegel.zero_rate(maturity) for maturity in MATURITIES],
        clean_price=price,
        start_price=start_price,
        yield_to_maturity=annual_yield,
    )
