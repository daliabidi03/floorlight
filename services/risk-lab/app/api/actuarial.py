"""Routes du module d'actuariat (ACT-00 à ACT-04), réservées à `actuarial:use`."""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Path, Query, status

from app.api.dependencies import Claims, Margins, Pricing, Products, Studies
from app.api.problems import NOT_FOUND_RESPONSES, VALIDATION_RESPONSES
from app.core.config import API_PREFIX
from app.schemas.actuarial import (
    ActuarialPathResponse,
    ActuarialStepResponse,
    ClaimModelRequest,
    ClaimModelResponse,
    ClaimProbabilityRequest,
    ClaimProbabilityResponse,
    InsuranceDatasetResponse,
    MarginReportResponse,
    PricingModelRequest,
    PricingModelResponse,
    PricingVariableResponse,
    ProductRequest,
    ProductResponse,
    ProductStatusRequest,
    QuoteRequest,
    QuoteResponse,
    ReservingRequest,
    ReservingStudyResponse,
    RuinRequest,
    RuinStudyResponse,
    StudySummaryResponse,
    TriangleResponse,
    pricing_variables,
    study_summary,
    to_claim_model,
    to_claim_probability,
    to_dataset_response,
    to_margin_report,
    to_pricing_model,
    to_product_response,
    to_quote_response,
    to_reserving_study,
    to_ruin_study,
    triangles,
)
from app.schemas.jobs import JobResponse, to_job_response
from app.services.actuarial_path import actuarial_path
from app.services.insurance_data import load_policies, summary_of
from app.services.margin_service import Segment
from app.services.study_service import RESERVING, RUIN
from floorlight_auth import PERMISSION_RESPONSES, CurrentUser, require_permission

PERMISSION = "actuarial:use"

router = APIRouter(
    prefix=f"{API_PREFIX}/actuarial",
    tags=["Actuariat"],
    dependencies=[Depends(require_permission(PERMISSION))],
    responses=PERMISSION_RESPONSES,
)


@router.get(
    "/dataset",
    operation_id="getInsuranceDataset",
    summary="Les contrats de référence : source, licence, traitements, chiffres clés",
    response_model=InsuranceDatasetResponse,
)
def get_insurance_dataset() -> InsuranceDatasetResponse:
    return to_dataset_response(summary_of(load_policies()))


@router.get(
    "/guided-path",
    operation_id="getActuarialGuidedPath",
    summary="Le parcours guidé : données, modèle, prime, marges, provisions, ruine (EXT-142)",
    response_model=ActuarialPathResponse,
)
def get_actuarial_guided_path() -> ActuarialPathResponse:
    return ActuarialPathResponse(
        steps=[
            ActuarialStepResponse(
                title=step.title,
                formula=step.formula,
                example=step.example,
                explanation=step.explanation,
                source=step.source,
            )
            for step in actuarial_path()
        ]
    )


@router.get(
    "/products",
    operation_id="listInsuranceProducts",
    summary="Mes produits d'assurance",
    response_model=list[ProductResponse],
)
def list_insurance_products(user: CurrentUser, products: Products) -> list[ProductResponse]:
    return [to_product_response(item) for item in products.products(user)]


@router.post(
    "/products",
    operation_id="createInsuranceProduct",
    summary="Créer un produit d'assurance",
    status_code=status.HTTP_201_CREATED,
    response_model=ProductResponse,
    responses=VALIDATION_RESPONSES,
)
def create_insurance_product(
    request: ProductRequest, user: CurrentUser, products: Products
) -> ProductResponse:
    return to_product_response(products.create(user, request.to_terms()))


@router.put(
    "/products/{productId}",
    operation_id="updateInsuranceProduct",
    summary="Modifier un de mes produits d'assurance",
    response_model=ProductResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES},
)
def update_insurance_product(
    product_id: Annotated[UUID, Path(alias="productId")],
    request: ProductRequest,
    user: CurrentUser,
    products: Products,
) -> ProductResponse:
    return to_product_response(products.update(user, product_id, request.to_terms()))


@router.put(
    "/products/{productId}/status",
    operation_id="setInsuranceProductStatus",
    summary="Archiver ou réactiver un de mes produits",
    response_model=ProductResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES},
)
def set_insurance_product_status(
    product_id: Annotated[UUID, Path(alias="productId")],
    request: ProductStatusRequest,
    user: CurrentUser,
    products: Products,
) -> ProductResponse:
    return to_product_response(products.set_archived(user, product_id, request.is_archived))


@router.get(
    "/pricing-variables",
    operation_id="listPricingVariables",
    summary="Les variables d'un tarif : bornes et valeurs possibles",
    response_model=list[PricingVariableResponse],
)
def list_pricing_variables() -> list[PricingVariableResponse]:
    return pricing_variables()


@router.post(
    "/pricing-models",
    operation_id="startPricingTraining",
    summary="Entraîner un modèle de tarification : un calcul long",
    status_code=status.HTTP_202_ACCEPTED,
    response_model=JobResponse,
    responses=VALIDATION_RESPONSES,
)
def start_pricing_training(
    request: PricingModelRequest, user: CurrentUser, pricing: Pricing
) -> JobResponse:
    job = pricing.enqueue(user, request.name, request.algorithm, request.variables)
    return to_job_response(job)


@router.get(
    "/pricing-models",
    operation_id="listPricingModels",
    summary="Mes modèles de tarification, à comparer",
    response_model=list[PricingModelResponse],
)
def list_pricing_models(user: CurrentUser, pricing: Pricing) -> list[PricingModelResponse]:
    return [to_pricing_model(row) for row in pricing.models(user)]


@router.post(
    "/pricing-models/{modelId}/quotes",
    operation_id="quotePremium",
    summary="La prime d'un contrat, expliquée",
    response_model=QuoteResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES},
)
def quote_premium(
    model_id: Annotated[UUID, Path(alias="modelId")],
    request: QuoteRequest,
    user: CurrentUser,
    pricing: Pricing,
) -> QuoteResponse:
    quote = pricing.quote(user, model_id, request.product_id, request.contract.to_contract())
    return to_quote_response(quote)


@router.get(
    "/margins",
    operation_id="getProductMargins",
    summary="Marge et ratio sinistres sur primes par segment, et simulation « et si »",
    response_model=MarginReportResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES},
)
def get_product_margins(
    model_id: Annotated[UUID, Query(alias="modelId")],
    product_id: Annotated[UUID, Query(alias="productId")],
    margins: Margins,
    user: CurrentUser,
    segment: Segment = Segment.AREA,
    rate_change: Annotated[float, Query(alias="rateChange", ge=-0.5, le=1.0)] = 0.0,
    deductible: Annotated[float | None, Query(ge=0, le=100_000)] = None,
) -> MarginReportResponse:
    report = margins.report(user, model_id, product_id, segment, rate_change, deductible)
    return to_margin_report(report, segment)


@router.post(
    "/claim-models",
    operation_id="startClaimTraining",
    summary="Entraîner un modèle de sinistralité : un calcul long",
    status_code=status.HTTP_202_ACCEPTED,
    response_model=JobResponse,
    responses=VALIDATION_RESPONSES,
)
def start_claim_training(
    request: ClaimModelRequest, user: CurrentUser, claims: Claims
) -> JobResponse:
    return to_job_response(claims.enqueue(user, request.name, request.algorithm, request.variables))


@router.get(
    "/claim-models",
    operation_id="listClaimModels",
    summary="Mes modèles de sinistralité, à comparer",
    response_model=list[ClaimModelResponse],
)
def list_claim_models(user: CurrentUser, claims: Claims) -> list[ClaimModelResponse]:
    return [to_claim_model(row) for row in claims.models(user)]


@router.post(
    "/claim-models/{modelId}/probabilities",
    operation_id="computeClaimProbability",
    summary="La probabilité de sinistre d'un contrat, expliquée",
    response_model=ClaimProbabilityResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES},
)
def compute_claim_probability(
    model_id: Annotated[UUID, Path(alias="modelId")],
    request: ClaimProbabilityRequest,
    user: CurrentUser,
    claims: Claims,
) -> ClaimProbabilityResponse:
    result = claims.probability(user, model_id, request.contract.to_contract())
    return to_claim_probability(result)


@router.get(
    "/triangles",
    operation_id="listTriangles",
    summary="Les triangles de développement disponibles",
    response_model=list[TriangleResponse],
)
def list_triangles() -> list[TriangleResponse]:
    return triangles()


@router.post(
    "/reserving-studies",
    operation_id="startReservingStudy",
    summary="Provisionner un triangle : un calcul long",
    status_code=status.HTTP_202_ACCEPTED,
    response_model=JobResponse,
    responses=VALIDATION_RESPONSES,
)
def start_reserving_study(
    request: ReservingRequest, user: CurrentUser, studies: Studies
) -> JobResponse:
    return to_job_response(studies.enqueue_reserving(user, request.triangle_code, request.a_priori))


@router.get(
    "/reserving-studies",
    operation_id="listReservingStudies",
    summary="Mes études de provisionnement",
    response_model=list[ReservingStudyResponse],
)
def list_reserving_studies(user: CurrentUser, studies: Studies) -> list[ReservingStudyResponse]:
    return [to_reserving_study(row) for row in studies.studies(user, RESERVING)]


@router.post(
    "/ruin-simulations",
    operation_id="startRuinSimulation",
    summary="Simuler la charge de sinistres et la ruine d'un produit : un calcul long",
    status_code=status.HTTP_202_ACCEPTED,
    response_model=JobResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES},
)
def start_ruin_simulation(request: RuinRequest, user: CurrentUser, studies: Studies) -> JobResponse:
    parameters = request.model_dump(mode="json")
    return to_job_response(studies.enqueue_ruin(user, parameters))


@router.get(
    "/ruin-simulations",
    operation_id="listRuinSimulations",
    summary="Mes simulations de ruine",
    response_model=list[RuinStudyResponse],
)
def list_ruin_simulations(user: CurrentUser, studies: Studies) -> list[RuinStudyResponse]:
    return [to_ruin_study(row) for row in studies.studies(user, RUIN)]


@router.get(
    "/studies",
    operation_id="listActuarialStudies",
    summary="Toutes mes études actuarielles, pour Mes analyses",
    response_model=list[StudySummaryResponse],
)
def list_actuarial_studies(
    user: CurrentUser, studies: Studies, pricing: Pricing, claims: Claims
) -> list[StudySummaryResponse]:
    summaries = [
        *(study_summary(row, "pricing", "Tarif") for row in pricing.models(user)),
        *(study_summary(row, "claims", "Sinistralité") for row in claims.models(user)),
        *(
            study_summary(row, "reserving", "Provisionnement")
            for row in studies.studies(user, RESERVING)
        ),
        *(study_summary(row, "ruin", "Simulation de ruine") for row in studies.studies(user, RUIN)),
    ]
    return sorted(summaries, key=lambda item: item.created_at, reverse=True)
