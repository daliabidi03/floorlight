"""Routes de l'agent de trading (IA-AGT-01 à 04, ADR-028 D13).

L'entraînement est long : `202 Accepted` et son job (ADR-002 D8). Chacun ne lit que ses propres
entraînements ; ceux d'un autre sont introuvables.
"""

from datetime import date
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Path, Response, status

from app.api.dependencies import TradingAgent
from app.api.problems import NOT_FOUND_RESPONSES, UNAVAILABLE_RESPONSES, VALIDATION_RESPONSES
from app.core.config import API_PREFIX
from app.schemas.jobs import JobResponse, to_job_response
from app.schemas.trading_agent import (
    AgentRunRequest,
    AgentRunResponse,
    AgentRunSummaryResponse,
    ReviewRequest,
    to_run_response,
    to_run_summary,
)
from floorlight_auth import PERMISSION_RESPONSES, CurrentUser, require_permission

router = APIRouter(
    prefix=API_PREFIX,
    tags=["Agent de trading"],
    dependencies=[Depends(require_permission("ai:use"))],
    responses=PERMISSION_RESPONSES,
)


models_router = APIRouter(
    prefix=API_PREFIX,
    tags=["Modèles IA"],
    dependencies=[Depends(require_permission("ai_model:manage"))],
    responses=PERMISSION_RESPONSES,
)


@models_router.get(
    "/agent-models/runs",
    operation_id="listRecentAgentRuns",
    summary="Les derniers entraînements de l'agent, sur toute la plateforme",
    response_model=list[AgentRunSummaryResponse],
)
def list_recent_agent_runs(agent: TradingAgent) -> list[AgentRunSummaryResponse]:
    return [to_run_summary(content) for content in agent.recent_runs()]


@router.post(
    "/agent-runs",
    operation_id="startAgentRun",
    summary="Entraîner l'agent sur un instrument (calcul long : suivi par son job)",
    status_code=status.HTTP_202_ACCEPTED,
    response_model=JobResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES, **UNAVAILABLE_RESPONSES},
)
def start_agent_run(
    request: AgentRunRequest, user: CurrentUser, agent: TradingAgent, response: Response
) -> JobResponse:
    job = agent.enqueue(user, request.symbol, request.algorithm)
    response.headers["Location"] = f"{API_PREFIX}/jobs/{job.id}"
    return to_job_response(job)


@router.get(
    "/agent-runs",
    operation_id="listAgentRuns",
    summary="Mes entraînements, du plus récent au plus ancien (sans le journal des décisions)",
    response_model=list[AgentRunSummaryResponse],
)
def list_agent_runs(user: CurrentUser, agent: TradingAgent) -> list[AgentRunSummaryResponse]:
    return [to_run_summary(content) for content in agent.runs(user)]


@router.get(
    "/agent-runs/{run_id}",
    operation_id="getAgentRun",
    summary="Un entraînement : comparaison, régimes, explications et journal des décisions",
    response_model=AgentRunResponse,
    responses=NOT_FOUND_RESPONSES,
)
def get_agent_run(run_id: UUID, user: CurrentUser, agent: TradingAgent) -> AgentRunResponse:
    return to_run_response(agent.run_of(user, run_id))


@router.put(
    "/agent-runs/{run_id}/decisions/{day}/review",
    operation_id="reviewAgentDecision",
    summary="Dire si l'on est d'accord avec une décision de l'agent",
    status_code=status.HTTP_204_NO_CONTENT,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES},
)
def review_agent_decision(
    run_id: UUID,
    day: Annotated[date, Path(description="Jour de la décision")],
    review: ReviewRequest,
    user: CurrentUser,
    agent: TradingAgent,
) -> None:
    agent.review(user, run_id, day, review.verdict.value)
