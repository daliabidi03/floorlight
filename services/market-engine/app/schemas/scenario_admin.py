"""Schémas de la gestion des scénarios de marché (ADM-10 ; ADR-025 D6).

La définition complète d'un scénario, phases et leçon comprises, que le joueur ne voit qu'au
débriefing. Les bornes du domaine (`definition.py`) restent la seule vérification qui compte ;
celles d'ici bornent seulement la taille de la demande.
"""

from datetime import datetime
from decimal import Decimal
from typing import Annotated

from pydantic import Field

from app.domain.instrument import AssetClass
from app.domain.scenarios.definition import (
    CODE_PATTERN,
    MAX_PHASES,
    MAX_TEXT_LENGTH,
    MAX_TITLE_LENGTH,
    ObjectiveKind,
    Scenario,
)
from app.domain.scenarios.objective_text import objective_text
from app.schemas.catalogue import CamelModel
from app.schemas.scenarios import ASSET_CODE_PATTERN
from app.services.errors import RuleViolationError
from app.services.scenario_admin_service import ManagedScenario
from app.services.scenario_codec import scenario_from_json, scenario_to_json

MAX_ASSETS = 6
Title = Annotated[str, Field(min_length=1, max_length=MAX_TITLE_LENGTH)]
Text = Annotated[str, Field(min_length=1, max_length=MAX_TEXT_LENGTH)]


class ScenarioAssetSchema(CamelModel):
    code: str = Field(pattern=ASSET_CODE_PATTERN, examples=["ACTIONS"])
    name: Title
    asset_class: AssetClass


class AssetMoveSchema(CamelModel):
    total_return: float = Field(description="Mouvement de la phase (0.10 = +10 %)")
    volatility: float = Field(description="Volatilité annualisée (0.20 = 20 %)")


class PhaseSchema(CamelModel):
    sessions: int
    title: Title
    headline: Text
    why: str = Field(
        default="", max_length=1_000, description="Pourquoi les prix bougent ainsi, en une phrase"
    )
    liquidity_factor: float = Field(default=1.0, description="1 : normale ; 8 : 8 fois plus cher")
    moves: dict[str, AssetMoveSchema]


class ObjectiveSchema(CamelModel):
    kind: ObjectiveKind
    threshold: float | None = None


class ScenarioDefinitionSchema(CamelModel):
    code: str = Field(pattern=CODE_PATTERN.pattern, examples=["krach"])
    title: Title
    summary: Text
    context: Text
    inspiration: Text
    lesson: Text
    capital: Decimal = Field(decimal_places=2)
    assets: list[ScenarioAssetSchema] = Field(min_length=1, max_length=MAX_ASSETS)
    allocation: dict[str, float]
    objective: ObjectiveSchema
    phases: list[PhaseSchema] = Field(min_length=1, max_length=MAX_PHASES)

    def to_scenario(self) -> Scenario:
        """Les bornes du domaine ; hors bornes : 422 avec l'explication."""
        try:
            return scenario_from_json(self.model_dump(mode="json", by_alias=True))
        except ValueError as problem:
            raise RuleViolationError("INVALID_SCENARIO", f"{problem}.") from problem


class ScenarioStatusRequest(CamelModel):
    is_archived: bool


class AdminScenarioSummaryResponse(CamelModel):
    code: str
    title: str
    session_count: int
    objective_text: str
    is_archived: bool
    is_historical: bool = Field(description="Une crise réelle : elle ne se modifie pas")
    updated_at: datetime
    run_count: int = Field(description="Parties jouées, en cours ou terminées")
    shock_asset: str | None = Field(
        description="L'actif qui perd le plus en une phase ; vide pour une crise réelle"
    )
    shock_move: float | None = Field(description="Son mouvement sur cette phase (-0.30 = -30 %)")
    asset_names: list[str] = Field(description="La portée : les actifs du scénario")


class AdminScenarioResponse(AdminScenarioSummaryResponse):
    definition: ScenarioDefinitionSchema


def to_admin_summary(managed: ManagedScenario) -> AdminScenarioSummaryResponse:
    scenario = managed.stored.scenario
    shock = scenario.worst_move
    return AdminScenarioSummaryResponse(
        code=scenario.code,
        title=scenario.title,
        session_count=scenario.session_count,
        objective_text=objective_text(scenario.objective),
        is_archived=managed.stored.is_archived,
        is_historical=scenario.history is not None,
        updated_at=managed.stored.updated_at,
        run_count=managed.run_count,
        shock_asset=None if shock is None else shock[0].name,
        shock_move=None if shock is None else shock[1],
        asset_names=[asset.name for asset in scenario.assets],
    )


def to_admin_response(managed: ManagedScenario) -> AdminScenarioResponse:
    summary = to_admin_summary(managed)
    return AdminScenarioResponse(
        **summary.model_dump(),
        definition=ScenarioDefinitionSchema.model_validate(
            scenario_to_json(managed.stored.scenario)
        ),
    )
