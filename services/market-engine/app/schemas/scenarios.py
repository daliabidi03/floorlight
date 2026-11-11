"""Schémas des scénarios de marché et de leurs parties (FOR-05 ; ADR-025).

Pendant la partie, rien de l'avenir : ni les phases à venir (leurs titres annonceraient la suite),
ni les cours des séances non jouées, ni la leçon. Le débriefing arrive avec la dernière séance.
"""

from datetime import date, datetime
from decimal import Decimal
from uuid import UUID

from pydantic import Field

from app.domain.instrument import AssetClass
from app.domain.scenarios.debrief import Debrief
from app.domain.scenarios.definition import (
    CODE_PATTERN,
    SCENARIO_CURRENCY,
    ObjectiveKind,
    Scenario,
)
from app.domain.scenarios.game import MAX_ADVANCE, MAX_ORDER_QUANTITY, ScenarioTrade
from app.domain.scenarios.objective_text import objective_text
from app.schemas.catalogue import CamelModel
from app.services.scenario_repository import RunStatus, RunSummary
from app.services.scenario_service import RunView
from floorlight_execution_model import OrderSide

ASSET_CODE_PATTERN = r"^[A-Z0-9]{1,20}$"


class ScenarioAssetResponse(CamelModel):
    code: str = Field(examples=["ACTIONS"])
    name: str = Field(examples=["Panier d'actions"])
    asset_class: AssetClass


class ObjectiveResponse(CamelModel):
    kind: ObjectiveKind
    threshold: float | None = Field(
        description="Rendement minimal (-0.05) ou perte maximale depuis le plus haut (0.10)"
    )
    text: str = Field(description="L'objectif en français simple")


class ScenarioHistoryResponse(CamelModel):
    first_day: date
    last_day: date


class ScenarioResponse(CamelModel):
    code: str = Field(examples=["krach"])
    title: str
    summary: str
    context: str = Field(description="La situation au départ")
    inspiration: str = Field(description="L'épisode réel dont il s'inspire")
    capital: Decimal
    currency: str = Field(description="Devise des montants du scénario", examples=["USD"])
    session_count: int
    assets: list[ScenarioAssetResponse]
    allocation: dict[str, float] = Field(description="Part du capital investie au départ")
    objective: ObjectiveResponse
    history: ScenarioHistoryResponse | None = Field(
        default=None, description="Une crise réelle : ses cours sont ceux qui ont eu lieu"
    )


class ScenarioRunCreateRequest(CamelModel):
    scenario_code: str = Field(pattern=CODE_PATTERN.pattern, examples=["krach"])


class ScenarioOrderRequest(CamelModel):
    asset: str = Field(pattern=ASSET_CODE_PATTERN, examples=["ACTIONS"])
    side: OrderSide
    quantity: int = Field(ge=1, le=int(MAX_ORDER_QUANTITY))


class AdvanceRequest(CamelModel):
    sessions: int = Field(ge=1, le=MAX_ADVANCE, description="Séances à jouer, de 1 à 5")


class RevealedSessionResponse(CamelModel):
    session: int = Field(description="0 : le départ")
    closes: dict[str, Decimal] = Field(description="Clôture de chaque actif")
    value: Decimal = Field(description="Valeur du portefeuille à la clôture")
    reference_value: Decimal = Field(description="Valeur de l'investisseur passif")


class RevealedPhaseResponse(CamelModel):
    first_session: int
    title: str
    headline: str = Field(description="La nouvelle qui ouvre la phase")
    why: str = Field(description="Pourquoi les prix bougent ainsi ; vide s'il n'est pas écrit")
    liquidity_factor: float = Field(description="1 : normale ; 8 : vendre coûte 8 fois plus cher")


class PositionResponse(CamelModel):
    asset: str
    quantity: Decimal
    price: Decimal = Field(description="Dernière clôture")
    value: Decimal


class PendingOrderResponse(CamelModel):
    asset: str
    side: OrderSide
    quantity: Decimal


class ScenarioTradeResponse(CamelModel):
    session: int = Field(description="Séance à l'ouverture de laquelle l'ordre s'est exécuté")
    asset: str
    side: OrderSide
    requested: Decimal
    quantity: Decimal
    price: Decimal
    notional: Decimal
    commission: Decimal
    spread_cost: Decimal
    impact_cost: Decimal
    total_cost: Decimal = Field(description="Frais, fourchette et impact, au centime")


class PhaseOutcomeResponse(CamelModel):
    title: str
    headline: str
    why: str
    first_session: int
    last_session: int
    moves: dict[str, float] = Field(description="Mouvement réalisé de chaque actif")
    liquidity_factor: float


class DebriefResponse(CamelModel):
    is_objective_met: bool
    final_value: Decimal
    total_return: float
    max_drawdown: float
    reference_final_value: Decimal
    reference_return: float
    reference_drawdown: float
    lesson: str = Field(description="Ce qu'il fallait retenir")
    phases: list[PhaseOutcomeResponse]


class ScenarioRunResponse(CamelModel):
    id: UUID
    scenario: ScenarioResponse
    status: RunStatus
    step: int = Field(description="Dernière séance jouée ; 0 au départ")
    session_count: int
    seed: int = Field(description="Graine des cours de cette partie")
    cash: Decimal
    value: Decimal
    return_since_start: float = Field(description="Rendement depuis le départ (0,05 = +5 %)")
    reference_return_since_start: float = Field(
        description="Le même pour l'investisseur passif, à la même séance"
    )
    positions: list[PositionResponse]
    sessions: list[RevealedSessionResponse] = Field(description="Les séances jouées seulement")
    phases: list[RevealedPhaseResponse] = Field(description="Les phases commencées seulement")
    pending: list[PendingOrderResponse]
    trades: list[ScenarioTradeResponse]
    started_at: datetime
    finished_at: datetime | None
    debrief: DebriefResponse | None = Field(description="À la fin de la partie seulement")


class ScenarioRunSummaryResponse(CamelModel):
    id: UUID
    scenario_code: str
    scenario_title: str
    step: int
    session_count: int
    status: RunStatus
    is_objective_met: bool | None
    final_return: float | None
    started_at: datetime
    finished_at: datetime | None


def to_scenario_response(scenario: Scenario) -> ScenarioResponse:
    return ScenarioResponse(
        code=scenario.code,
        title=scenario.title,
        summary=scenario.summary,
        context=scenario.context,
        inspiration=scenario.inspiration,
        capital=scenario.capital,
        currency=SCENARIO_CURRENCY,
        session_count=scenario.session_count,
        assets=[
            ScenarioAssetResponse(code=asset.code, name=asset.name, asset_class=asset.asset_class)
            for asset in scenario.assets
        ],
        allocation=dict(scenario.allocation),
        objective=ObjectiveResponse(
            kind=scenario.objective.kind,
            threshold=scenario.objective.threshold,
            text=objective_text(scenario.objective),
        ),
        history=None
        if scenario.history is None
        else ScenarioHistoryResponse(
            first_day=scenario.history.first_day, last_day=scenario.history.last_day
        ),
    )


def _trade_response(trade: ScenarioTrade) -> ScenarioTradeResponse:
    return ScenarioTradeResponse(
        session=trade.session,
        asset=trade.asset,
        side=trade.side,
        requested=trade.requested,
        quantity=trade.quantity,
        price=trade.price,
        notional=trade.notional,
        commission=trade.commission,
        spread_cost=trade.spread_cost,
        impact_cost=trade.impact_cost,
        total_cost=(trade.commission + trade.spread_cost + trade.impact_cost).quantize(
            Decimal("0.01")
        ),
    )


def _debrief_response(debrief: Debrief, scenario: Scenario) -> DebriefResponse:
    return DebriefResponse(
        is_objective_met=debrief.is_objective_met,
        final_value=debrief.final_value,
        total_return=debrief.total_return,
        max_drawdown=debrief.max_drawdown,
        reference_final_value=debrief.reference_values[-1],
        reference_return=debrief.reference_return,
        reference_drawdown=debrief.reference_drawdown,
        lesson=scenario.lesson,
        phases=[
            PhaseOutcomeResponse(
                title=phase.title,
                headline=phase.headline,
                why=phase.why,
                first_session=phase.first_session,
                last_session=phase.last_session,
                moves=phase.moves,
                liquidity_factor=phase.liquidity_factor,
            )
            for phase in debrief.phases
        ],
    )


def to_run_response(view: RunView) -> ScenarioRunResponse:
    run = view.run
    state = run.state
    scenario = run.scenario
    last_closes = run.closes[state.step]
    return ScenarioRunResponse(
        id=run.id,
        scenario=to_scenario_response(scenario),
        status=run.status,
        step=state.step,
        session_count=scenario.session_count,
        seed=run.seed,
        cash=state.cash.quantize(Decimal("0.01")),
        value=state.values[-1],
        return_since_start=float(state.values[-1] / state.values[0] - 1),
        reference_return_since_start=float(
            view.reference_values[state.step] / view.reference_values[0] - 1
        ),
        positions=[
            PositionResponse(
                asset=asset.code,
                quantity=state.quantities[asset.code],
                price=last_closes[asset.code],
                value=(state.quantities[asset.code] * last_closes[asset.code]).quantize(
                    Decimal("0.01")
                ),
            )
            for asset in scenario.assets
        ],
        sessions=[
            RevealedSessionResponse(
                session=session,
                closes=run.closes[session],
                value=state.values[session],
                reference_value=view.reference_values[session],
            )
            for session in range(state.step + 1)
        ],
        phases=[
            RevealedPhaseResponse(
                first_session=scenario.first_session_of(index),
                title=phase.title,
                headline=phase.headline,
                why=phase.why,
                liquidity_factor=phase.liquidity_factor,
            )
            for index, phase in enumerate(scenario.phases)
            if scenario.first_session_of(index) <= state.step
        ],
        pending=[
            PendingOrderResponse(asset=order.asset, side=order.side, quantity=order.quantity)
            for order in state.pending
        ],
        trades=[_trade_response(trade) for trade in state.trades],
        started_at=run.started_at,
        finished_at=run.finished_at,
        debrief=None if view.debrief is None else _debrief_response(view.debrief, scenario),
    )


def to_run_summary_response(summary: RunSummary) -> ScenarioRunSummaryResponse:
    return ScenarioRunSummaryResponse(
        id=summary.id,
        scenario_code=summary.scenario_code,
        scenario_title=summary.scenario_title,
        step=summary.step,
        session_count=summary.session_count,
        status=summary.status,
        is_objective_met=summary.is_objective_met,
        final_return=summary.final_return,
        started_at=summary.started_at,
        finished_at=summary.finished_at,
    )
