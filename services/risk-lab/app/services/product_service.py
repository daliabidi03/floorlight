"""Créer et modifier un produit d'assurance (ACT-00)."""

from collections.abc import Callable
from datetime import datetime
from uuid import UUID, uuid4

from app.domain.insurance_product import (
    MAX_TOTAL_LOADING,
    InsuranceProduct,
    ProductTerms,
    has_valid_limit,
    has_valid_loadings,
)
from app.services.errors import NotFoundError, ServiceError
from app.services.product_repository import ProductRepository
from floorlight_auth import AuthenticatedUser

PERCENT = 100


class ProductNotFoundError(NotFoundError):
    def __init__(self) -> None:
        super().__init__("PRODUCT_NOT_FOUND", "Ce produit d'assurance n'existe pas.")


class LoadingsTooHighError(ServiceError):
    def __init__(self) -> None:
        limit = int(MAX_TOTAL_LOADING * PERCENT)
        super().__init__(
            "LOADINGS_TOO_HIGH", f"Frais et bénéfice doivent rester sous {limit} % du tarif."
        )


class LimitBelowDeductibleError(ServiceError):
    def __init__(self) -> None:
        super().__init__("LIMIT_BELOW_DEDUCTIBLE", "Le plafond doit dépasser la franchise.")


def _checked(terms: ProductTerms) -> ProductTerms:
    if not has_valid_loadings(terms):
        raise LoadingsTooHighError
    if not has_valid_limit(terms):
        raise LimitBelowDeductibleError
    return terms


class ProductService:
    def __init__(self, repository: ProductRepository, clock: Callable[[], datetime]) -> None:
        self.repository = repository
        self.clock = clock

    def products(self, author: AuthenticatedUser) -> list[InsuranceProduct]:
        return self.repository.list_of(author.user_id)

    def product(self, author: AuthenticatedUser, product_id: UUID) -> InsuranceProduct:
        found = self.repository.find(product_id, author.user_id)
        if found is None:
            raise ProductNotFoundError
        return found

    def create(self, author: AuthenticatedUser, terms: ProductTerms) -> InsuranceProduct:
        product_id = uuid4()
        self.repository.insert(product_id, author.user_id, _checked(terms), self.clock())
        return InsuranceProduct(product_id, terms, is_archived=False)

    def update(
        self, author: AuthenticatedUser, product_id: UUID, terms: ProductTerms
    ) -> InsuranceProduct:
        if not self.repository.update(product_id, author.user_id, _checked(terms), self.clock()):
            raise ProductNotFoundError
        return self.product(author, product_id)

    def set_archived(
        self, author: AuthenticatedUser, product_id: UUID, is_archived: bool
    ) -> InsuranceProduct:
        if not self.repository.set_archived(product_id, author.user_id, is_archived, self.clock()):
            raise ProductNotFoundError
        return self.product(author, product_id)
