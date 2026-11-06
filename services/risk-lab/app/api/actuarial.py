"""Routes du module d'actuariat (ACT-00 à ACT-04), réservées à `actuarial:use`."""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Path, status

from app.api.dependencies import Products
from app.api.problems import NOT_FOUND_RESPONSES, VALIDATION_RESPONSES
from app.core.config import API_PREFIX
from app.schemas.actuarial import (
    InsuranceDatasetResponse,
    ProductRequest,
    ProductResponse,
    ProductStatusRequest,
    to_dataset_response,
    to_product_response,
)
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
