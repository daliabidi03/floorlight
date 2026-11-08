"""Tarifer : entraîner, comparer, calculer une prime expliquée (ACT-01, ADR-038 D4)."""

import logging
import threading
from collections.abc import Callable
from dataclasses import asdict, dataclass
from datetime import datetime
from functools import lru_cache
from typing import Any
from uuid import UUID, uuid4

import pandas as pd
from sqlalchemy import Engine
from sqlalchemy.exc import SQLAlchemyError

from app.domain.insurance_product import InsuranceBranch, InsuranceProduct
from app.domain.pricing import commercial_premium, coverage_factor, premium_sentence, to_money
from app.ml.model_store import ACTUARIAL_EXPERIMENT, ModelStore, TrainingRecord
from app.ml.pricing_models import (
    VARIABLES,
    Algorithm,
    PricingMeasures,
    PricingModel,
    background_of,
    explain_contract,
    fit_pricing,
    global_importance,
    lime_check,
    measure,
    premium_spread,
    reference_measures,
    split_policies,
)
from app.services.errors import NotFoundError, ServiceError
from app.services.insurance_data import CURRENCY, load_policies
from app.services.pricing_repository import PricingRepository
from app.services.product_service import ProductService
from floorlight_auth import AuthenticatedUser
from floorlight_jobs import Job, JobRepository, ProgressReporter

PRICING_TRAINING_KIND = "pricing_training"
DEFAULT_SEED = 20261106
EXPLANATION_METHOD = (
    "Valeur de Shapley exacte (SHAP) : chaque combinaison de variables est rejouée sur 48 contrats "
    "tirés au hasard. Les contributions s'additionnent pour redonner l'écart à la moyenne. LIME, "
    "un modèle local différent, sert de contrôle"
)


class PricingModelNotFoundError(NotFoundError):
    def __init__(self) -> None:
        super().__init__("PRICING_MODEL_NOT_FOUND", "Ce modèle de tarification n'existe pas.")


class ProductNotPriceableError(ServiceError):
    def __init__(self) -> None:
        super().__init__(
            "PRODUCT_NOT_PRICEABLE",
            "Ce tarif est appris sur des contrats automobiles en euros : il ne vaut que pour un "
            "produit de cette branche et de cette devise.",
        )


class UnknownVariableError(ServiceError):
    def __init__(self, name: str) -> None:
        super().__init__("UNKNOWN_VARIABLE", f"Variable inconnue : {name}.")


class UnknownChoiceError(ServiceError):
    def __init__(self, name: str, value: str) -> None:
        super().__init__("UNKNOWN_CHOICE", f"Valeur inconnue pour {name} : {value}.")


@dataclass(frozen=True)
class Contract:
    """Le profil d'un assuré et de son véhicule."""

    driver_age: int
    bonus_malus: int
    vehicle_age: int
    vehicle_power: int
    density: int
    area: str
    fuel: str
    vehicle_brand: str
    region: str


@dataclass(frozen=True)
class QuoteExplanation:
    sentence: str
    base_value: float
    output: float
    # (variable, valeur du contrat, part en euros), de la plus forte à la plus faible
    contributions: list[tuple[str, str, float]]
    importance: dict[str, float]
    check_weights: dict[str, float]


@dataclass(frozen=True)
class Quote:
    model_id: UUID
    model_name: str
    model_created_at: datetime
    product_name: str
    currency: str
    frequency: float | None
    mean_cost: float | None
    model_premium: float
    coverage_share: float
    pure_premium: str
    commercial_premium: str
    low_premium: str
    high_premium: str
    expense_loading: str
    profit_loading: str
    explanation: QuoteExplanation


_logger = logging.getLogger(__name__)
# Modèles ajustés gardés en mémoire par le service ; les plus récents sont préparés au démarrage
MAX_FITTED_MODELS = 6
# Un ajustement à la fois : une requête qui arrive pendant la préparation attend son résultat au
# lieu de refaire le même calcul en parallèle
_FIT_LOCK = threading.Lock()


def fitted_model(algorithm: Algorithm, variables: tuple[str, ...], seed: int) -> PricingModel:
    """Le même modèle qu'à l'entraînement : mêmes contrats, mêmes variables, même graine."""
    with _FIT_LOCK:
        return _fit_once(algorithm, variables, seed)


@lru_cache(maxsize=MAX_FITTED_MODELS)
def _fit_once(algorithm: Algorithm, variables: tuple[str, ...], seed: int) -> PricingModel:
    train, _ = split_policies(load_policies(), seed)
    return fit_pricing(train, algorithm, variables, seed)


def prepared_model_count() -> int:
    """Nombre de modèles ajustés gardés en mémoire."""
    return _fit_once.cache_info().currsize


def forget_fitted_models() -> None:
    """Oublie les modèles ajustés : le prochain usage les ajuste à nouveau."""
    with _FIT_LOCK:
        _fit_once.cache_clear()


def warm_up_pricing_models(engine: Engine) -> int:
    """
    Ajuste à l'avance les derniers modèles enregistrés : le premier calcul de marges ou de devis
    après un redémarrage ne dépasse plus le délai du gateway (10 s). Renvoie le nombre de modèles
    préparés ; une base injoignable est signalée au journal et laisse l'ajustement à la demande.
    """
    try:
        recipes = PricingRepository(engine).latest_recipes(MAX_FITTED_MODELS)
    except SQLAlchemyError:
        _logger.warning("préparation des modèles de tarification impossible : base injoignable")
        return 0
    for algorithm, variables, seed in recipes:
        fitted_model(Algorithm(algorithm), variables, seed)
    _logger.info("modèles de tarification préparés : %d", len(recipes))
    return len(recipes)


def checked_variables(variables: list[str]) -> tuple[str, ...]:
    """Les variables dans leur ordre de référence : même choix, même modèle."""
    unknown = next((name for name in variables if name not in VARIABLES), None)
    if unknown is not None:
        raise UnknownVariableError(unknown)
    return tuple(name for name in VARIABLES if name in variables)


def _measures(measures: PricingMeasures) -> dict[str, Any]:
    return asdict(measures)


def _metrics(measures: PricingMeasures, reference: PricingMeasures) -> dict[str, float]:
    return {
        "premium_deviance": measures.premium_deviance,
        "reference_premium_deviance": reference.premium_deviance,
        "gini": measures.gini,
        "predicted_to_observed": measures.predicted_to_observed,
    }


class PricingService:
    def __init__(
        self,
        jobs: JobRepository,
        repository: PricingRepository,
        products: ProductService,
        store: ModelStore,
        clock: Callable[[], datetime],
        seed: int = DEFAULT_SEED,
    ) -> None:
        self.jobs = jobs
        self.repository = repository
        self.products = products
        self.store = store
        self.clock = clock
        self.seed = seed

    def enqueue(
        self, author: AuthenticatedUser, name: str, algorithm: Algorithm, variables: list[str]
    ) -> Job:
        parameters = {
            "name": name,
            "algorithm": algorithm.value,
            "variables": list(checked_variables(variables)),
        }
        return self.jobs.enqueue(author.user_id, PRICING_TRAINING_KIND, parameters, self.clock())

    def run(self, job: Job, progress: ProgressReporter) -> UUID:
        algorithm = Algorithm(str(job.parameters["algorithm"]))
        variables = tuple(str(name) for name in list(job.parameters["variables"]))
        train, test = split_policies(load_policies(), self.seed)
        progress.report(10, "Apprentissage de la fréquence et du coût")
        model = fit_pricing(train, algorithm, variables, self.seed)
        progress.report(40, "Mesures sur les contrats mis de côté")
        measures = measure(model, test)
        reference = reference_measures(train, test)
        progress.report(55, "Réapprentissages pour mesurer l'incertitude")
        spread = premium_spread(train, test, algorithm, variables, self.seed)
        progress.report(85, "Importance des variables")
        background = background_of(train, self.seed)
        importance = global_importance(model, test, background)
        model_id = uuid4()
        run_id = self.store.save_measures(
            TrainingRecord(
                run_name=f"tarif-{algorithm.value.lower()}",
                params={"variables": ",".join(variables), "seed": str(self.seed)},
                metrics=_metrics(measures, reference),
                tags={"floorlight.model": "pricing", "floorlight.algorithm": algorithm.value},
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
                "measures": _measures(measures),
                "reference": _measures(reference),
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
            raise PricingModelNotFoundError
        return found

    def priceable(self, author: AuthenticatedUser, product_id: UUID) -> InsuranceProduct:
        product = self.products.product(author, product_id)
        if product.terms.branch is not InsuranceBranch.MOTOR or product.terms.currency != CURRENCY:
            raise ProductNotPriceableError
        return product

    def quote(
        self, author: AuthenticatedUser, model_id: UUID, product_id: UUID, contract: Contract
    ) -> Quote:
        """F-ACT-02 à 04, F-ACT-06, F-ACT-07 : la prime d'un contrat, et pourquoi."""
        stored = self.model(author, model_id)
        product = self.priceable(author, product_id)
        check_choices(contract)
        content = stored["content"]
        variables = tuple(content["variables"])
        algorithm = Algorithm(stored["algorithm"])
        model = fitted_model(algorithm, variables, content["seed"])
        train, _ = split_policies(load_policies(), content["seed"])
        background = background_of(train, content["seed"])
        row = pd.DataFrame([asdict(contract)])
        premium = float(model.predict_premium(row)[0])
        frequency = model.predict_frequency(row)
        mean_cost = model.predict_cost(row)
        terms = product.terms
        claimed = train[train["claim_count"] > 0]
        share = coverage_factor(
            (claimed["claim_amount"] / claimed["claim_count"]).to_numpy(),
            claimed["claim_count"].to_numpy(dtype=float),
            float(terms.deductible),
            None if terms.coverage_limit is None else float(terms.coverage_limit),
        )
        pure = to_money(premium * share)
        low, high = 1 - content["spread"], 1 + content["spread"]
        return Quote(
            model_id=stored["id"],
            model_name=stored["name"],
            model_created_at=stored["created_at"],
            product_name=terms.name,
            currency=CURRENCY,
            frequency=None if frequency is None else float(frequency[0]),
            mean_cost=None if mean_cost is None else float(mean_cost[0]),
            model_premium=premium,
            coverage_share=share,
            pure_premium=str(pure),
            commercial_premium=str(
                commercial_premium(pure, terms.expense_loading, terms.profit_loading)
            ),
            low_premium=str(
                commercial_premium(
                    to_money(float(pure) * low), terms.expense_loading, terms.profit_loading
                )
            ),
            high_premium=str(
                commercial_premium(
                    to_money(float(pure) * high), terms.expense_loading, terms.profit_loading
                )
            ),
            expense_loading=str(terms.expense_loading),
            profit_loading=str(terms.profit_loading),
            explanation=_explanation(
                model, row, background, content["importance"], content["seed"]
            ),
        )


def _explanation(
    model: PricingModel,
    row: pd.DataFrame,
    background: pd.DataFrame,
    importance: dict[str, float],
    seed: int,
) -> QuoteExplanation:
    shares = explain_contract(model, row, background)
    base = float(model.predict_premium(background).mean())
    output = float(model.predict_premium(row)[0])
    ordered = sorted(shares.items(), key=lambda item: -abs(item[1]))
    return QuoteExplanation(
        sentence=premium_sentence(
            output, base, [(VARIABLES[name].label, value) for name, value in ordered]
        ),
        base_value=base,
        output=output,
        contributions=[(name, str(row[name].iloc[0]), value) for name, value in ordered],
        importance=importance,
        check_weights=lime_check(model, row, background, seed),
    )


def choices_of(policies: pd.DataFrame, name: str) -> list[str]:
    return sorted(policies[name].astype(str).unique().tolist())


def check_choices(contract: Contract) -> None:
    policies = load_policies()
    for name in ("area", "fuel", "vehicle_brand", "region"):
        value = str(getattr(contract, name))
        if value not in choices_of(policies, name):
            raise UnknownChoiceError(VARIABLES[name].label, value)
