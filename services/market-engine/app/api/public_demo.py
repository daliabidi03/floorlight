"""Démonstrations publiques de la page d'accueil (ADR-015) : publiques par exception (ADR-005 §6),
sans état, sans donnée de personne et sans aucun cours de fournisseur."""

from typing import Annotated

from fastapi import APIRouter, Query

from app.api.dependencies import DataSources, PlatformPulse, PublicDemo
from app.core.config import API_PREFIX
from app.schemas.public_demo import (
    MAX_STEPS,
    DemoExecutionResponse,
    DemoOrderRequest,
    OfficialSourceResponse,
    PlatformPulseResponse,
    PricePathResponse,
    to_execution_response,
    to_official_source_response,
    to_price_path_response,
    to_pulse_response,
)

MAX_SEED = 2**31 - 1

router = APIRouter(prefix=f"{API_PREFIX}/public", tags=["Public"])


@router.get(
    "/demo/price-path",
    operation_id="getDemoPricePath",
    summary="Trajectoire GBM en base 100, avec la dérive et la volatilité d'un modèle du moteur",
    response_model=PricePathResponse,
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
)
def get_platform_pulse(pulse: PlatformPulse) -> PlatformPulseResponse:
    return to_pulse_response(pulse.read())


@router.get(
    "/sources",
    operation_id="listOfficialSources",
    summary="Institutions publiques dont Floorlight cite les données, avec leur licence",
    response_model=list[OfficialSourceResponse],
)
def list_official_sources(sources: DataSources) -> list[OfficialSourceResponse]:
    return [to_official_source_response(source) for source in sources.find_official()]
