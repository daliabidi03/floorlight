"""Les échanges du module d'actuariat (ACT-00 à ACT-04, ADR-038)."""

from decimal import Decimal
from typing import Literal
from uuid import UUID

from pydantic import Field

from app.domain.insurance_product import (
    BRANCH_LABELS,
    InsuranceBranch,
    InsuranceProduct,
    ProductTerms,
)
from app.schemas.banks import CamelModel
from app.services.insurance_data import (
    CURRENCY,
    FULL_POLICY_COUNT,
    RETRIEVED_ON,
    SOURCE_LICENCE,
    SOURCE_NAME,
    SOURCE_URL,
    TREATMENTS,
    PortfolioSummary,
)

MAX_COVERAGES = 10
MAX_LOADING = Decimal("0.8")


class ProductRequest(CamelModel):
    name: str = Field(min_length=3, max_length=80)
    branch: InsuranceBranch
    coverages: list[str] = Field(min_length=1, max_length=MAX_COVERAGES)
    deductible: Decimal = Field(ge=0, max_digits=14, decimal_places=2)
    coverage_limit: Decimal | None = Field(default=None, gt=0, max_digits=14, decimal_places=2)
    expense_loading: Decimal = Field(ge=0, le=MAX_LOADING, decimal_places=4)
    profit_loading: Decimal = Field(ge=0, le=MAX_LOADING, decimal_places=4)
    currency: Literal["EUR", "USD", "TND"]

    def to_terms(self) -> ProductTerms:
        return ProductTerms(
            name=self.name,
            branch=self.branch,
            coverages=self.coverages,
            deductible=self.deductible,
            coverage_limit=self.coverage_limit,
            expense_loading=self.expense_loading,
            profit_loading=self.profit_loading,
            currency=self.currency,
        )


class ProductResponse(ProductRequest):
    id: UUID
    branch_label: str
    is_archived: bool


class ProductStatusRequest(CamelModel):
    is_archived: bool


class InsuranceDatasetResponse(CamelModel):
    name: str
    url: str
    licence: str
    retrieved_on: str
    currency: str
    full_policy_count: int
    treatments: list[str]
    policy_count: int
    exposure_years: float
    claim_count: int
    claim_amount: float
    claim_frequency: float
    mean_claim_cost: float
    pure_premium: float


def to_product_response(product: InsuranceProduct) -> ProductResponse:
    terms = product.terms
    return ProductResponse(
        id=product.id,
        name=terms.name,
        branch=terms.branch,
        branch_label=BRANCH_LABELS[terms.branch],
        coverages=terms.coverages,
        deductible=terms.deductible,
        coverage_limit=terms.coverage_limit,
        expense_loading=terms.expense_loading,
        profit_loading=terms.profit_loading,
        currency=terms.currency,
        is_archived=product.is_archived,
    )


def to_dataset_response(summary: PortfolioSummary) -> InsuranceDatasetResponse:
    return InsuranceDatasetResponse(
        name=SOURCE_NAME,
        url=SOURCE_URL,
        licence=SOURCE_LICENCE,
        retrieved_on=RETRIEVED_ON,
        currency=CURRENCY,
        full_policy_count=FULL_POLICY_COUNT,
        treatments=list(TREATMENTS),
        policy_count=summary.policy_count,
        exposure_years=summary.exposure_years,
        claim_count=summary.claim_count,
        claim_amount=summary.claim_amount,
        claim_frequency=summary.claim_frequency,
        mean_claim_cost=summary.mean_claim_cost,
        pure_premium=summary.pure_premium,
    )
