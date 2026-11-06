"""La probabilité de sinistre d'un contrat, expliquée (ACT-03, ADR-038 D6)."""

from collections.abc import Callable
from dataclasses import asdict, dataclass
from datetime import datetime
from functools import lru_cache
from typing import Any
from uuid import UUID, uuid4

import pandas as pd

from app.ml.claim_models import (
    ClaimAlgorithm,
    ClaimMeasures,
    ClaimModel,
    fit_claim_model,
    measure_claims,
    probability_spread,
    reference_claims,
)
from app.ml.model_store import ACTUARIAL_EXPERIMENT, ModelStore, TrainingRecord
from app.ml.pricing_models import (
    VARIABLES,
    background_of,
    importance_of,
    lime_of_row,
    shapley_of_row,
    split_policies,
)
from app.services.errors import NotFoundError
from app.services.insurance_data import load_policies
from app.services.pricing_repository import ClaimModelRepository
from app.services.pricing_service import Contract, check_choices, checked_variables
from floorlight_auth import AuthenticatedUser
from floorlight_jobs import Job, JobRepository, ProgressReporter

CLAIM_TRAINING_KIND = "claim_training"
DEFAULT_SEED = 20261106
PERCENT = 100
EXPLANATION_METHOD = (
    "Valeur de Shapley exacte (SHAP) : chaque combinaison de variables est rejouée sur 48 contrats "
    "tirés au hasard, pour une année d'exposition. Les contributions s'additionnent pour redonner "
    "l'écart à la moyenne. LIME sert de contrôle"
)


class ClaimModelNotFoundError(NotFoundError):
    def __init__(self) -> None:
        super().__init__("CLAIM_MODEL_NOT_FOUND", "Ce modèle de sinistralité n'existe pas.")


@dataclass(frozen=True)
class ClaimProbability:
    model_id: UUID
    model_name: str
    model_created_at: datetime
    probability: float
    low: float
    high: float
    base_rate: float
    sentence: str
    # (variable, valeur du contrat, part en probabilité), de la plus forte à la plus faible
    contributions: list[tuple[str, str, float]]
    importance: dict[str, float]
    check_weights: dict[str, float]


@lru_cache(maxsize=4)
def fitted_claim_model(
    algorithm: ClaimAlgorithm, variables: tuple[str, ...], seed: int
) -> ClaimModel:
    train, _ = split_policies(load_policies(), seed)
    return fit_claim_model(train, algorithm, variables, seed)


def _points(value: float) -> str:
    return f"{abs(value) * PERCENT:.1f}".replace(".", ",")


def probability_sentence(
    probability: float, average: float, contributions: list[tuple[str, float]]
) -> str:
    """La phrase d'une probabilité : par rapport à la moyenne, et son facteur principal."""
    gap = probability - average
    direction = "au-dessus" if gap >= 0 else "en dessous"
    opening = f"Ce contrat est {_points(gap)} points {direction} de la moyenne"
    heaviest = max(contributions, key=lambda item: abs(item[1]), default=None)
    if heaviest is None:
        return f"{opening}."
    label, value = heaviest
    sign = "+" if value >= 0 else "-"
    return f"{opening} : le facteur principal est {label.lower()} ({sign}{_points(value)} points)."


class ClaimService:
    def __init__(
        self,
        jobs: JobRepository,
        repository: ClaimModelRepository,
        store: ModelStore,
        clock: Callable[[], datetime],
        seed: int = DEFAULT_SEED,
    ) -> None:
        self.jobs = jobs
        self.repository = repository
        self.store = store
        self.clock = clock
        self.seed = seed

    def enqueue(
        self,
        author: AuthenticatedUser,
        name: str,
        algorithm: ClaimAlgorithm,
        variables: list[str],
    ) -> Job:
        parameters = {
            "name": name,
            "algorithm": algorithm.value,
            "variables": list(checked_variables(variables)),
        }
        return self.jobs.enqueue(author.user_id, CLAIM_TRAINING_KIND, parameters, self.clock())

    def run(self, job: Job, progress: ProgressReporter) -> UUID:
        algorithm = ClaimAlgorithm(str(job.parameters["algorithm"]))
        variables = tuple(str(name) for name in list(job.parameters["variables"]))
        train, test = split_policies(load_policies(), self.seed)
        progress.report(10, "Apprentissage")
        model = fit_claim_model(train, algorithm, variables, self.seed)
        progress.report(40, "Mesures sur les contrats mis de côté")
        measures = measure_claims(model, test)
        reference = reference_claims(train, test)
        progress.report(55, "Réapprentissages pour mesurer l'incertitude")
        spread = probability_spread(train, test, algorithm, variables, self.seed)
        progress.report(85, "Importance des variables")
        importance = importance_of(
            model.predict_annual, variables, test, background_of(train, self.seed)
        )
        model_id = uuid4()
        run_id = self.store.save_measures(
            TrainingRecord(
                run_name=f"sinistres-{algorithm.value.lower()}",
                params={"variables": ",".join(variables), "seed": str(self.seed)},
                metrics=_metrics(measures, reference),
                tags={"floorlight.model": "claims", "floorlight.algorithm": algorithm.value},
                experiment=ACTUARIAL_EXPERIMENT,
            )
        )
        self.repository.insert(
            model_id,
            job.owner_id,
            str(job.parameters["name"]),
            algorithm.value,
            {
                "variables": list(variables),
                "measures": asdict(measures),
                "reference": asdict(reference),
                "importance": importance,
                "spread": spread,
                "train_rows": len(train),
                "test_rows": len(test),
                "seed": self.seed,
            },
            run_id,
            self.clock(),
        )
        return model_id

    def models(self, author: AuthenticatedUser) -> list[dict[str, Any]]:
        return self.repository.list_of(author.user_id)

    def model(self, author: AuthenticatedUser, model_id: UUID) -> dict[str, Any]:
        found = self.repository.find(model_id, author.user_id)
        if found is None:
            raise ClaimModelNotFoundError
        return found

    def probability(
        self, author: AuthenticatedUser, model_id: UUID, contract: Contract
    ) -> ClaimProbability:
        stored = self.model(author, model_id)
        check_choices(contract)
        content = stored["content"]
        variables = tuple(content["variables"])
        seed = content["seed"]
        model = fitted_claim_model(ClaimAlgorithm(stored["algorithm"]), variables, seed)
        train, _ = split_policies(load_policies(), seed)
        background = background_of(train, seed)
        row = pd.DataFrame([{**asdict(contract), "exposure": 1.0}])
        probability = float(model.predict_annual(row)[0])
        average = float(model.predict_annual(background).mean())
        shares = shapley_of_row(model.predict_annual, variables, row, background)
        ordered = sorted(shares.items(), key=lambda item: -abs(item[1]))
        spread = content["spread"]
        return ClaimProbability(
            model_id=stored["id"],
            model_name=stored["name"],
            model_created_at=stored["created_at"],
            probability=probability,
            low=probability * (1 - spread),
            high=min(probability * (1 + spread), 1.0),
            base_rate=average,
            sentence=probability_sentence(
                probability, average, [(VARIABLES[name].label, value) for name, value in ordered]
            ),
            contributions=[(name, str(row[name].iloc[0]), value) for name, value in ordered],
            importance=content["importance"],
            check_weights=lime_of_row(model.predict_annual, variables, row, background, seed),
        )


def _metrics(measures: ClaimMeasures, reference: ClaimMeasures) -> dict[str, float]:
    return {
        "auc": measures.auc,
        "brier": measures.brier,
        "log_loss": measures.log_loss,
        "reference_brier": reference.brier,
        "reference_log_loss": reference.log_loss,
    }
