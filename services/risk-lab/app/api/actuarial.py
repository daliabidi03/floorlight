"""Routes du module d'actuariat (ACT-00 à ACT-04), réservées à `actuarial:use`."""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Path, status

from app.api.dependencies import Pricing, Products
from app.api.problems import NOT_FOUND_RESPONSES, VALIDATION_RESPONSES
from app.core.config import API_PREFIX
from app.schemas.actuarial import (
    InsuranceDatasetResponse,
    PricingModelRequest,
    PricingModelResponse,
    PricingVariableResponse,
    ProductRequest,
    ProductResponse,
    ProductStatusRequest,
    QuoteRequest,
    QuoteResponse,
    pricing_variables,
    to_dataset_response,
    to_pricing_model,
    to_product_response,
    to_quote_response,
)
from app.schemas.jobs import JobResponse, to_job_response
from app.services.insurance_data import load_policies, summary_of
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
