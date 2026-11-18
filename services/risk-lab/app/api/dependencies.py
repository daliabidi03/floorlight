"""Dépendances FastAPI partagées par les routes : elles lisent ce que `create_app` a préparé."""

from collections.abc import Callable
from datetime import datetime
from typing import Annotated

from fastapi import Depends, Request
from sqlalchemy import Engine

from app.core.config import Settings
from app.core.database import DatabaseProbe
from app.ml.model_store import ModelStore
from app.services.claim_service import ClaimService
from app.services.job_service import JobService
from app.services.margin_service import MarginService
from app.services.pricing_repository import ClaimModelRepository, PricingRepository
from app.services.pricing_service import PricingService
from app.services.product_repository import ProductRepository
from app.services.product_service import ProductService
from app.services.publication_service import PublicationService
from app.services.scenario_repository import ScenarioRepository
from app.services.scenario_service import ScenarioService
from app.services.stress_admin_service import StressAdminService
from app.services.stress_explanation_service import StressExplanationService
from app.services.stress_model_service import StressModelService
from app.services.stress_test_repository import StressTestRepository
from app.services.stress_test_service import StressTestService
from app.services.study_repository import StudyRepository
from app.services.study_service import StudyService
from app.services.threshold_repository import ThresholdRepository
from floorlight_jobs import JobRepository


def get_app_settings(request: Request) -> Settings:
    settings: Settings = request.app.state.settings
    return settings


def get_database_probe(request: Request) -> DatabaseProbe:
    probe: DatabaseProbe = request.app.state.database_probe
    return probe


def get_database_engine(request: Request) -> Engine:
    engine: Engine = request.app.state.database_engine
    return engine


def get_clock(request: Request) -> Callable[[], datetime]:
    clock: Callable[[], datetime] = request.app.state.clock
    return clock


AppSettings = Annotated[Settings, Depends(get_app_settings)]
Database = Annotated[DatabaseProbe, Depends(get_database_probe)]
EngineDependency = Annotated[Engine, Depends(get_database_engine)]
ClockDependency = Annotated[Callable[[], datetime], Depends(get_clock)]


def get_job_service(engine: EngineDependency, clock: ClockDependency) -> JobService:
    return JobService(JobRepository(engine), clock)


def get_model_store(request: Request) -> ModelStore:
    store: ModelStore = request.app.state.model_store
    return store


def get_stress_models(
    engine: EngineDependency,
    clock: ClockDependency,
    store: Annotated[ModelStore, Depends(get_model_store)],
) -> StressModelService:
    return StressModelService(engine, JobRepository(engine), store, clock)


StressModels = Annotated[StressModelService, Depends(get_stress_models)]


def get_scenarios(engine: EngineDependency, clock: ClockDependency) -> ScenarioService:
    return ScenarioService(
        JobRepository(engine), ScenarioRepository(engine), ThresholdRepository(engine), clock
    )


Scenarios = Annotated[ScenarioService, Depends(get_scenarios)]


def get_stress_tests(
    engine: EngineDependency, clock: ClockDependency, scenarios: Scenarios
) -> StressTestService:
    return StressTestService(JobRepository(engine), StressTestRepository(engine), scenarios, clock)


Jobs = Annotated[JobService, Depends(get_job_service)]
StressTests = Annotated[StressTestService, Depends(get_stress_tests)]


def get_publications(engine: EngineDependency) -> PublicationService:
    return PublicationService(engine)


Publications = Annotated[PublicationService, Depends(get_publications)]


def get_stress_explanations(tests: StressTests) -> StressExplanationService:
    return StressExplanationService(tests)


StressExplanations = Annotated[StressExplanationService, Depends(get_stress_explanations)]


def get_stress_admin(engine: EngineDependency) -> StressAdminService:
    return StressAdminService(engine, ScenarioRepository(engine), ThresholdRepository(engine))


StressAdmin = Annotated[StressAdminService, Depends(get_stress_admin)]


def get_products(engine: EngineDependency, clock: ClockDependency) -> ProductService:
    return ProductService(ProductRepository(engine), clock)


Products = Annotated[ProductService, Depends(get_products)]


def get_pricing(
    engine: EngineDependency,
    clock: ClockDependency,
    products: Products,
    store: Annotated[ModelStore, Depends(get_model_store)],
) -> PricingService:
    return PricingService(JobRepository(engine), PricingRepository(engine), products, store, clock)


Pricing = Annotated[PricingService, Depends(get_pricing)]


def get_margins(pricing: Pricing) -> MarginService:
    return MarginService(pricing)


Margins = Annotated[MarginService, Depends(get_margins)]


def get_claims(
    engine: EngineDependency,
    clock: ClockDependency,
    store: Annotated[ModelStore, Depends(get_model_store)],
) -> ClaimService:
    return ClaimService(JobRepository(engine), ClaimModelRepository(engine), store, clock)


Claims = Annotated[ClaimService, Depends(get_claims)]


def get_studies(
    engine: EngineDependency, clock: ClockDependency, products: Products
) -> StudyService:
    return StudyService(JobRepository(engine), StudyRepository(engine), products, clock)


Studies = Annotated[StudyService, Depends(get_studies)]
