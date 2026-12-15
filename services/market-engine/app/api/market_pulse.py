"""Pouls des marchés du Command Center (EXT-243, partie B.2, ADR-110 B2) : régime du marché,
largeur, volatilité réalisée du S&P 500, quatre indices et leurs 20 séances, plus fortes variations
du jour et prochaines publications officielles. Pour un utilisateur connecté (`market:read`) ; la
même réponse pour tous, sans donnée personnelle : gardée comme une réponse publique."""

from fastapi import APIRouter, Depends

from app.api.dependencies import MarketPulses, PublicResponses
from app.api.public_cache import PRICES_MAX_AGE_SECONDS
from app.core.config import API_PREFIX
from app.schemas.market_pulse import MarketPulseResponse, to_market_pulse_response
from floorlight_auth import PERMISSION_RESPONSES, require_permission

PULSE_KEY = ("command-center", "pulse")

router = APIRouter(
    prefix=f"{API_PREFIX}/command-center",
    tags=["Command Center"],
    dependencies=[Depends(require_permission("market:read"))],
    responses=PERMISSION_RESPONSES,
)


@router.get(
    "/pulse",
    operation_id="getMarketPulse",
    summary="Pouls des marchés : régime calculé, largeur, volatilité, indices, variations, agenda",
    response_model=MarketPulseResponse,
)
def get_market_pulse(pulses: MarketPulses, responses: PublicResponses) -> MarketPulseResponse:
    return responses.get_or_compute(
        PULSE_KEY, PRICES_MAX_AGE_SECONDS, lambda: to_market_pulse_response(pulses.pulse())
    )
