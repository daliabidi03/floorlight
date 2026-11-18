"""La valorisation des produits structurés (EXT-145, ADR-090), pour qui structure des produits
(`structuring:manage` : l'analyste et l'administration). Rapide et sans enregistrement : pas de job.
"""

from fastapi import APIRouter, Depends

from app.api.dependencies import StructuredProducts
from app.api.option_lab import RULES
from app.api.problems import NOT_FOUND_RESPONSES, VALIDATION_RESPONSES
from app.core.config import API_PREFIX
from app.schemas.structured_products import (
    StructuredValuationRequest,
    StructuredValuationResponse,
    to_structured_response,
)
from floorlight_auth import PERMISSION_RESPONSES, require_permission

router = APIRouter(
    prefix=API_PREFIX,
    tags=["Structuration"],
    dependencies=[Depends(require_permission("structuring:manage"))],
    responses=PERMISSION_RESPONSES,
)


@router.post(
    "/structured-products/valuations",
    operation_id="valueStructuredProduct",
    summary="Capital garanti ou reverse convertible : obligation + options, par Black-Scholes",
    response_model=StructuredValuationResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES, **RULES},
)
def value_structured_product(
    request: StructuredValuationRequest, products: StructuredProducts
) -> StructuredValuationResponse:
    return to_structured_response(products.value(request.to_request()))
