"""Routes des stratégies et des backtests (ANA-03, ANA-04, ANA-05, UI-09 ; ADR-021).

Réservées à la permission `strategy:run` (trader, analyste, administrateur). Un backtest est un
calcul long : `POST` répond `202 Accepted` avec le job et l'en-tête `Location` (ADR-002 D8) ; le
résultat ne se lit que par son propriétaire, comme son rapport PDF.
"""

from typing import Annotated, Any
from uuid import UUID

from fastapi import APIRouter, Depends, Path, Response, status

from app.api.dependencies import Backtests, Clock, DataSources
from app.api.problems import NOT_FOUND_RESPONSES, VALIDATION_RESPONSES
from app.core.config import API_PREFIX
from app.domain.backtest.description import describe_rules
from app.domain.instrument import SYMBOL_PATTERN
from app.schemas.backtests import (
    BacktestCreateRequest,
    BacktestResponse,
    BacktestSummaryResponse,
    HistoryRangeResponse,
    JobResponse,
    StrategyChoiceRequest,
    StrategyTemplateResponse,
    to_backtest_response,
    to_history_range_response,
    to_job_response,
    to_summary_response,
    to_template_response,
)
from app.schemas.strategy_rules import (
    RulesCheckResponse,
    StrategyRulesSchema,
    to_rules,
)
from app.services.backtest_report import render_backtest_report
from app.services.backtest_service import BacktestRequest, StrategyChoice, custom_rules_problem
from app.services.errors import RuleViolationError
from floorlight_auth import PERMISSION_RESPONSES, CurrentUser, ProblemDetail, require_permission

PERMISSION = "strategy:run"
PDF_MEDIA_TYPE = "application/pdf"

router = APIRouter(
    prefix=API_PREFIX,
    tags=["Stratégies et backtesting"],
    dependencies=[Depends(require_permission(PERMISSION))],
    responses=PERMISSION_RESPONSES,
)

RULES: dict[int | str, dict[str, Any]] = {
    status.HTTP_422_UNPROCESSABLE_CONTENT: {
        "model": ProblemDetail,
        "description": "Instrument non négociable, période hors de l'historique, paramètres hors "
        "bornes",
    },
}


@router.get(
    "/strategy-templates",
    operation_id="listStrategyTemplates",
    summary="La bibliothèque de stratégies et leurs paramètres modifiables",
    response_model=list[StrategyTemplateResponse],
)
def list_strategy_templates(backtests: Backtests) -> list[StrategyTemplateResponse]:
    return [to_template_response(template) for template in backtests.templates()]


@router.get(
    "/instruments/{symbol}/history-range",
    operation_id="getHistoryRange",
    summary="Les jours qu'un backtest de cet instrument peut couvrir",
    response_model=HistoryRangeResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES, **RULES},
)
def get_history_range(
    symbol: Annotated[str, Path(pattern=SYMBOL_PATTERN.pattern, description="Symbole, ex. KO")],
    backtests: Backtests,
) -> HistoryRangeResponse:
    return to_history_range_response(backtests.history_range(symbol))


@router.post(
    "/backtests",
    operation_id="startBacktest",
    summary="Lancer un backtest (calcul long : suivi par son job)",
    status_code=status.HTTP_202_ACCEPTED,
    response_model=JobResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES, **RULES},
)
def start_backtest(
    body: BacktestCreateRequest, user: CurrentUser, backtests: Backtests, response: Response
) -> JobResponse:
    request = BacktestRequest(
        name=body.name,
        symbol=body.symbol,
        first_day=body.first_day,
        last_day=body.last_day,
        initial_capital=body.initial_capital,
        strategies=tuple(_choice(choice) for choice in body.strategies),
        stop_loss=body.stop_loss,
        take_profit=body.take_profit,
    )
    job = backtests.start(user.user_id, request)
    response.headers["Location"] = f"{API_PREFIX}/jobs/{job.id}"
    return to_job_response(job)


@router.post(
    "/strategy-rules/check",
    operation_id="checkStrategyRules",
    summary="Vérifier les règles d'une stratégie construite, et les lire en français",
    response_model=RulesCheckResponse,
    responses=VALIDATION_RESPONSES,
)
def check_strategy_rules(body: StrategyRulesSchema) -> RulesCheckResponse:
    """Le constructeur l'appelle pendant la saisie : mêmes bornes qu'au lancement du backtest."""
    try:
        rules = to_rules(body)
    except ValueError as problem:
        return RulesCheckResponse(is_valid=False, problem=f"{problem}.", rules_text=[])
    problem_text = custom_rules_problem(rules)
    return RulesCheckResponse(
        is_valid=problem_text is None, problem=problem_text, rules_text=describe_rules(rules)
    )


@router.get(
    "/backtests",
    operation_id="listBacktests",
    summary="Mes backtests, du plus récent au plus ancien (sans courbes)",
    response_model=list[BacktestSummaryResponse],
)
def list_backtests(user: CurrentUser, backtests: Backtests) -> list[BacktestSummaryResponse]:
    return [to_summary_response(summary) for summary in backtests.summaries(user.user_id)]


@router.get(
    "/backtests/{backtestId}",
    operation_id="getBacktest",
    summary="Un de mes backtests : mesures, courbes et exécutions de chaque stratégie",
    response_model=BacktestResponse,
    responses=NOT_FOUND_RESPONSES,
)
def get_backtest(
    backtest_id: Annotated[UUID, Path(alias="backtestId")],
    user: CurrentUser,
    backtests: Backtests,
    sources: DataSources,
) -> BacktestResponse:
    backtest = backtests.backtest(user.user_id, backtest_id)
    return to_backtest_response(backtest, sources.find_all(backtest.sources))


@router.get(
    "/backtests/{backtestId}/report.pdf",
    operation_id="getBacktestReport",
    summary="Le rapport PDF d'un de mes backtests : sources, méthode, courbes, mesures et règles",
    response_class=Response,
    responses={
        status.HTTP_200_OK: {
            "content": {PDF_MEDIA_TYPE: {"schema": {"type": "string", "format": "binary"}}},
            "description": "Le rapport, à télécharger",
        },
        **NOT_FOUND_RESPONSES,
    },
)
def get_backtest_report(
    backtest_id: Annotated[UUID, Path(alias="backtestId")],
    user: CurrentUser,
    backtests: Backtests,
    sources: DataSources,
    clock: Clock,
) -> Response:
    backtest = backtests.backtest(user.user_id, backtest_id)
    report = render_backtest_report(backtest, sources.find_all(backtest.sources), clock())
    file_name = f"backtest-{backtest.symbol}-{backtest.created_at:%Y%m%d-%H%M}.pdf"
    return Response(
        content=report,
        media_type=PDF_MEDIA_TYPE,
        headers={
            "Content-Disposition": f'attachment; filename="{file_name}"',
            "Cache-Control": "private, no-store",
        },
    )


def _choice(choice: StrategyChoiceRequest) -> StrategyChoice:
    """Une stratégie demandée ; des règles construites hors des bornes sont refusées (422)."""
    if choice.rules is None:
        return StrategyChoice(choice.template_id, dict(choice.parameters))
    try:
        rules = to_rules(choice.rules)
    except ValueError as problem:
        raise RuleViolationError("INVALID_STRATEGY", f"{choice.name} : {problem}.") from problem
    return StrategyChoice(None, {}, name=choice.name, rules=rules)
