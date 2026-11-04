"""Démonstrations publiques de la page d'accueil (ADR-015) : publiques par exception (ADR-005 §6),
sans état, sans donnée de personne et sans aucun cours de fournisseur."""

from typing import Annotated

from fastapi import APIRouter, Query

from app.api.dependencies import DataSources, PlatformPulse, PublicDemo, PublicResponses
from app.api.public_cache import PRICES_MAX_AGE_SECONDS, REFERENCE_MAX_AGE_SECONDS, cached_publicly
from app.core.config import API_PREFIX
from app.schemas.public_demo import (
    MAX_STEPS,
    DemoExecutionResponse,
    DemoOrderRequest,
    PlatformPulseResponse,
    PricePathResponse,
    PublicSourceResponse,
    to_execution_response,
    to_price_path_response,
    to_public_source_response,
    to_pulse_response,
)

MAX_SEED = 2**31 - 1

router = APIRouter(prefix=f"{API_PREFIX}/public", tags=["Public"])


@router.get(
    "/demo/price-path",
    operation_id="getDemoPricePath",
    summary="Trajectoire GBM en base 100, avec la dérive et la volatilité d'un modèle du moteur",
    response_model=PricePathResponse,
    dependencies=[cached_publicly(PRICES_MAX_AGE_SECONDS)],
)
def get_demo_price_path(
    demo: PublicDemo,
    steps: Annotated[int, Query(ge=10, le=MAX_STEPS, description="Journées simulées")] = 120,
    seed: Annotated[int, Query(ge=0, le=MAX_SEED, description="Graine du hasard")] = 0,
) -> PricePathResponse:
    return to_price_path_response(demo.price_path(steps, seed))


@router.post(
    "/demo/execution",
    operation_id="executeDemoOrder",
    summary="Achat au marché de l'action de démonstration, par le modèle d'exécution unique",
    response_model=DemoExecutionResponse,
)
def execute_demo_order(demo: PublicDemo, order: DemoOrderRequest) -> DemoExecutionResponse:
    return to_execution_response(demo.buy(order.quantity, order.price, order.cash))


@router.get(
    "/pulse",
    operation_id="getPlatformPulse",
    summary="Pouls de la plateforme : cotations par seconde, délais, services en ligne",
    response_model=PlatformPulseResponse,
    dependencies=[cached_publicly(PRICES_MAX_AGE_SECONDS)],
)
def get_platform_pulse(pulse: PlatformPulse) -> PlatformPulseResponse:
    return to_pulse_response(pulse.read())


@router.get(
    "/sources",
    operation_id="listPublicSources",
    summary="Toutes les sources de Floorlight : ce que chacune fournit, sa fréquence et son "
    "retard, sa licence (page « Sources et méthodologie »)",
    response_model=list[PublicSourceResponse],
    dependencies=[cached_publicly(REFERENCE_MAX_AGE_SECONDS)],
)
def list_public_sources(
    sources: DataSources, responses: PublicResponses
) -> list[PublicSourceResponse]:
    return responses.get_or_compute(
        "sources",
        REFERENCE_MAX_AGE_SECONDS,
        lambda: [to_public_source_response(source) for source in sources.find_every()],
    )
