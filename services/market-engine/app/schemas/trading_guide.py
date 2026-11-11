"""Contrat du guide « Comment trader ici » (EXT-74)."""

from pydantic import Field

from app.domain.trading_guide import ANSWERS, STEPS
from app.schemas.catalogue import CamelModel
from app.schemas.executions import ExecutionParametersResponse, to_parameters_response
from app.services.execution_parameters_service import ExecutionParametersView


class TradingGuideStepResponse(CamelModel):
    title: str
    text: str


class TradingGuideAnswerResponse(CamelModel):
    question: str
    answer: str


class TradingGuideResponse(CamelModel):
    steps: list[TradingGuideStepResponse]
    answers: list[TradingGuideAnswerResponse]
    costs: list[ExecutionParametersResponse] = Field(
        description="Les coûts en vigueur par classe d'actif, ceux qui exécuteront l'ordre"
    )


def to_trading_guide(views: list[ExecutionParametersView]) -> TradingGuideResponse:
    return TradingGuideResponse(
        steps=[TradingGuideStepResponse(title=step.title, text=step.text) for step in STEPS],
        answers=[
            TradingGuideAnswerResponse(question=item.question, answer=item.answer)
            for item in ANSWERS
        ],
        costs=[to_parameters_response(view) for view in views],
    )
