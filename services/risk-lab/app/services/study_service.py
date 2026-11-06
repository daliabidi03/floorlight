"""Provisionner et simuler la ruine : des calculs longs, gardés (ACT-04, ACT-00, ADR-038)."""

from collections.abc import Callable
from dataclasses import asdict
from datetime import datetime
from typing import Any
from uuid import UUID, uuid4

import numpy as np

from app.domain.reserving import (
    actual_next_diagonal,
    bornhuetter_ferguson,
    chain_ladder,
    next_diagonal_of_bornhuetter_ferguson,
    next_diagonal_of_chain_ladder,
    without_last_diagonal,
)
from app.domain.ruin import RuinAssumptions, ruin_result, simulate_claims
from app.ml.reserving import (
    TRIANGLES,
    TriangleCode,
    boosted_reserves,
    load_triangle,
    mack_errors,
    next_diagonal_of_boosting,
)
from app.services.errors import NotFoundError
from app.services.product_service import ProductService
from app.services.study_repository import StudyRepository
from floorlight_auth import AuthenticatedUser
from floorlight_jobs import Job, JobRepository, ProgressReporter

RESERVING_KIND = "reserving_study"
RUIN_KIND = "ruin_simulation"
RESERVING = "RESERVING"
RUIN = "RUIN"
DEFAULT_SEED = 20261106


class StudyNotFoundError(NotFoundError):
    def __init__(self) -> None:
        super().__init__("STUDY_NOT_FOUND", "Cette étude n'existe pas.")


def _rounded_grid(values: Any) -> list[list[float | None]]:
    return [
        [None if np.isnan(value) else float(value) for value in line] for line in values.tolist()
    ]


def reserving_content(code: TriangleCode, a_priori: float | None, seed: int) -> dict[str, Any]:
    """F-ACT-10 à 12 : les méthodes côte à côte, puis le rétro-test sur la dernière diagonale."""
    triangle = load_triangle(code)
    values = triangle.values
    ladder = chain_ladder(values)
    chosen = float(np.mean(ladder.ultimates)) if a_priori is None else a_priori
    errors, total_error = mack_errors(triangle)
    fergusons = bornhuetter_ferguson(values, chosen)
    boosted = boosted_reserves(values, seed)
    earlier = without_last_diagonal(values)
    earlier_a_priori = (
        float(np.mean(chain_ladder(earlier[:-1, :-1]).ultimates)) if a_priori is None else a_priori
    )
    info = TRIANGLES[code]
    return {
        "triangle_code": code.value,
        "triangle_name": info.name,
        "description": info.description,
        "source": info.source,
        "is_synthetic": info.is_synthetic,
        "origins": triangle.origins,
        "ages": triangle.ages,
        "values": _rounded_grid(values),
        "factors": ladder.factors,
        "cumulative_factors": ladder.cumulative_factors,
        "a_priori": chosen,
        "is_a_priori_given": a_priori is not None,
        "lines": [
            {
                "origin": origin,
                "latest": ladder.latest[index],
                "ultimate": ladder.ultimates[index],
                "reserve": ladder.reserves[index],
                "mack_error": errors[index],
                "ferguson_reserve": fergusons[index],
                "boosted_reserve": boosted[index],
            }
            for index, origin in enumerate(triangle.origins)
        ],
        "total_reserve": ladder.total_reserve,
        "total_mack_error": total_error,
        "total_ferguson": float(sum(fergusons)),
        "total_boosted": float(sum(boosted)),
        "actual_diagonal": actual_next_diagonal(values),
        "ladder_diagonal": next_diagonal_of_chain_ladder(earlier),
        "ferguson_diagonal": next_diagonal_of_bornhuetter_ferguson(earlier, earlier_a_priori),
        "boosted_diagonal": next_diagonal_of_boosting(values, seed),
    }


class StudyService:
    def __init__(
        self,
        jobs: JobRepository,
        repository: StudyRepository,
        products: ProductService,
        clock: Callable[[], datetime],
        seed: int = DEFAULT_SEED,
    ) -> None:
        self.jobs = jobs
        self.repository = repository
        self.products = products
        self.clock = clock
        self.seed = seed

    def enqueue_reserving(
        self, author: AuthenticatedUser, code: TriangleCode, a_priori: float | None
    ) -> Job:
        parameters = {"triangle_code": code.value, "a_priori": a_priori}
        return self.jobs.enqueue(author.user_id, RESERVING_KIND, parameters, self.clock())

    def run_reserving(self, job: Job, progress: ProgressReporter) -> UUID:
        code = TriangleCode(str(job.parameters["triangle_code"]))
        given = job.parameters["a_priori"]
        progress.report(30, "Chain-Ladder, Mack et Bornhuetter-Ferguson")
        content = reserving_content(code, None if given is None else float(str(given)), self.seed)
        study_id = uuid4()
        self.repository.insert(
            study_id, job.owner_id, RESERVING, content["triangle_name"], content, self.clock()
        )
        return study_id

    def enqueue_ruin(self, author: AuthenticatedUser, parameters: dict[str, Any]) -> Job:
        self.products.product(author, UUID(str(parameters["product_id"])))
        return self.jobs.enqueue(author.user_id, RUIN_KIND, parameters, self.clock())

    def run_ruin(self, job: Job, progress: ProgressReporter) -> UUID:
        parameters = job.parameters
        terms = self._product_terms(job)
        assumptions = RuinAssumptions(
            contracts=int(str(parameters["contracts"])),
            frequency=float(str(parameters["frequency"])),
            mean_cost=float(str(parameters["mean_cost"])),
            cost_variation=float(str(parameters["cost_variation"])),
            deductible=float(terms.deductible),
            limit=None if terms.coverage_limit is None else float(terms.coverage_limit),
            premium=float(str(parameters["premium"])),
            expense_loading=float(terms.expense_loading),
            capital=float(str(parameters["capital"])),
            years=int(str(parameters["years"])),
            simulations=int(str(parameters["simulations"])),
        )
        progress.report(20, "Tirage des sinistres, année après année")
        claims = simulate_claims(assumptions, self.seed)
        progress.report(80, "Probabilité de ruine")
        result = ruin_result(assumptions, claims)
        content = {
            "product_name": terms.name,
            "currency": terms.currency,
            "assumptions": asdict(assumptions),
            "result": asdict(result),
            "seed": self.seed,
        }
        study_id = uuid4()
        self.repository.insert(study_id, job.owner_id, RUIN, terms.name, content, self.clock())
        return study_id

    def _product_terms(self, job: Job) -> Any:
        product = self.products.repository.find(
            UUID(str(job.parameters["product_id"])), job.owner_id
        )
        if product is None:
            raise StudyNotFoundError
        return product.terms

    def studies(self, author: AuthenticatedUser, kind: str) -> list[dict[str, Any]]:
        return self.repository.list_of(author.user_id, kind)

    def study(self, author: AuthenticatedUser, kind: str, study_id: UUID) -> dict[str, Any]:
        found = self.repository.find(study_id, author.user_id, kind)
        if found is None:
            raise StudyNotFoundError
        return found
