"""Un produit d'assurance (ACT-00) : ce que le tarif, la marge et la simulation réutilisent."""

from dataclasses import dataclass
from decimal import Decimal
from enum import StrEnum
from uuid import UUID

# Au-delà, presque toute la prime paierait les frais et le bénéfice, pas les sinistres
MAX_TOTAL_LOADING = Decimal("0.9")


class InsuranceBranch(StrEnum):
    MOTOR = "MOTOR"
    HOME = "HOME"
    HEALTH = "HEALTH"
    TRAVEL = "TRAVEL"


BRANCH_LABELS = {
    InsuranceBranch.MOTOR: "Automobile",
    InsuranceBranch.HOME: "Habitation",
    InsuranceBranch.HEALTH: "Santé",
    InsuranceBranch.TRAVEL: "Voyage",
}


@dataclass(frozen=True)
class ProductTerms:
    """Les conditions d'un produit, avant tout enregistrement."""

    name: str
    branch: InsuranceBranch
    coverages: list[str]
    deductible: Decimal
    # Le plafond d'indemnisation par sinistre ; `None` : sans plafond
    coverage_limit: Decimal | None
    expense_loading: Decimal
    profit_loading: Decimal
    currency: str


@dataclass(frozen=True)
class InsuranceProduct:
    id: UUID
    terms: ProductTerms
    is_archived: bool


def has_valid_loadings(terms: ProductTerms) -> bool:
    return terms.expense_loading + terms.profit_loading < MAX_TOTAL_LOADING


def has_valid_limit(terms: ProductTerms) -> bool:
    """Le plafond doit laisser quelque chose à indemniser au-dessus de la franchise."""
    return terms.coverage_limit is None or terms.coverage_limit > terms.deductible
