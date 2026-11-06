"""Les produits d'assurance d'un analyste (table `insurance_products`)."""

import json
from datetime import datetime
from uuid import UUID

from sqlalchemy import Engine, RowMapping, text

from app.domain.insurance_product import InsuranceBranch, InsuranceProduct, ProductTerms

COLUMNS = (
    "id, name, branch, coverages, deductible, coverage_limit, expense_loading, profit_loading, "
    "currency, is_archived"
)


def _product(row: RowMapping) -> InsuranceProduct:
    return InsuranceProduct(
        id=row["id"],
        terms=ProductTerms(
            name=row["name"],
            branch=InsuranceBranch(row["branch"]),
            coverages=list(row["coverages"]),
            deductible=row["deductible"],
            coverage_limit=row["coverage_limit"],
            expense_loading=row["expense_loading"],
            profit_loading=row["profit_loading"],
            currency=row["currency"],
        ),
        is_archived=row["is_archived"],
    )


def _values(terms: ProductTerms) -> dict[str, object]:
    return {
        "name": terms.name,
        "branch": terms.branch.value,
        "coverages": json.dumps(terms.coverages, ensure_ascii=False),
        "deductible": terms.deductible,
        "coverage_limit": terms.coverage_limit,
        "expense_loading": terms.expense_loading,
        "profit_loading": terms.profit_loading,
        "currency": terms.currency,
    }


class ProductRepository:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    def insert(self, product_id: UUID, owner_id: UUID, terms: ProductTerms, at: datetime) -> None:
        with self.engine.begin() as connection:
            connection.execute(
                text(
                    """
                    INSERT INTO insurance_products
                        (id, owner_id, name, branch, coverages, deductible, coverage_limit,
                         expense_loading, profit_loading, currency, created_at, updated_at)
                    VALUES (:id, :owner_id, :name, :branch, CAST(:coverages AS jsonb), :deductible,
                            :coverage_limit, :expense_loading, :profit_loading, :currency,
                            :at, :at)
                    """
                ),
                {"id": product_id, "owner_id": owner_id, "at": at, **_values(terms)},
            )

    def update(self, product_id: UUID, owner_id: UUID, terms: ProductTerms, at: datetime) -> bool:
        with self.engine.begin() as connection:
            result = connection.execute(
                text(
                    """
                    UPDATE insurance_products
                    SET name = :name, branch = :branch, coverages = CAST(:coverages AS jsonb),
                        deductible = :deductible, coverage_limit = :coverage_limit,
                        expense_loading = :expense_loading, profit_loading = :profit_loading,
                        currency = :currency, updated_at = :at
                    WHERE id = :id AND owner_id = :owner_id
                    """
                ),
                {"id": product_id, "owner_id": owner_id, "at": at, **_values(terms)},
            )
        return result.rowcount > 0

    def set_archived(
        self, product_id: UUID, owner_id: UUID, is_archived: bool, at: datetime
    ) -> bool:
        with self.engine.begin() as connection:
            result = connection.execute(
                text(
                    "UPDATE insurance_products SET is_archived = :is_archived, updated_at = :at "
                    "WHERE id = :id AND owner_id = :owner_id"
                ),
                {"id": product_id, "owner_id": owner_id, "is_archived": is_archived, "at": at},
            )
        return result.rowcount > 0

    def list_of(self, owner_id: UUID) -> list[InsuranceProduct]:
        query = text(
            f"SELECT {COLUMNS} FROM insurance_products "  # noqa: S608
            "WHERE owner_id = :owner_id ORDER BY is_archived, created_at DESC"
        )
        with self.engine.connect() as connection:
            rows = connection.execute(query, {"owner_id": owner_id}).mappings().all()
        return [_product(row) for row in rows]

    def find(self, product_id: UUID, owner_id: UUID) -> InsuranceProduct | None:
        query = text(
            f"SELECT {COLUMNS} FROM insurance_products "  # noqa: S608
            "WHERE id = :id AND owner_id = :owner_id"
        )
        with self.engine.connect() as connection:
            row = (
                connection.execute(query, {"id": product_id, "owner_id": owner_id})
                .mappings()
                .one_or_none()
            )
        return None if row is None else _product(row)
