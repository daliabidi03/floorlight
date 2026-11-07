"""Les réponses du duel contre l'agent (EXT-02)."""

from datetime import date
from uuid import UUID

from pydantic import Field

from app.schemas.trend import DISCLAIMER, CamelModel
from app.services.scenario_duel_service import (
    DuelView,
    debrief_of,
    first_day_of,
    standings_of,
)

METHOD = (
    "L'agent apprend sur les seules séances d'avant la crise, puis décide à chaque clôture avec ce "
    "qu'il sait ce jour-là. Il ne joue que le S&P 500 ou ses liquidités, avec les mêmes coûts que "
    "vous. Cours réels : ceux de votre partie."
)


class ScenarioDuelRequest(CamelModel):
    run_id: UUID


class DuelStandingResponse(CamelModel):
    rank: int
    name: str
    final_value: float
    total_return: float


class DuelTradeResponse(CamelModel):
    day: date
    close: float
    action: str
    confidence: float = Field(description="La part de sa politique sur cette action, de 0 à 1")
    why: str = Field(description="Ce qui a le plus porté la décision, selon SHAP")


class ScenarioDuelResponse(CamelModel):
    run_id: UUID
    title: str
    currency: str
    capital: float
    first_day: date
    last_day: date
    standings: list[DuelStandingResponse]
    debrief: list[str]
    algorithm: str
    seed: int
    training_steps: int
    train_last_day: date
    max_drawdown: float
    trades: list[DuelTradeResponse]
    method: str = METHOD
    disclaimer: str = DISCLAIMER


def to_duel_response(run_id: UUID, view: DuelView) -> ScenarioDuelResponse:
    play = view.play
    return ScenarioDuelResponse(
        run_id=run_id,
        title=view.context.title,
        currency=view.context.currency,
        capital=view.context.capital,
        first_day=first_day_of(view),
        last_day=date.fromisoformat(view.context.last_day),
        standings=[DuelStandingResponse(**item) for item in standings_of(view)],
        debrief=debrief_of(view),
        algorithm=play["algorithm"],
        seed=play["seed"],
        training_steps=play["training_steps"],
        train_last_day=play["train_last_day"],
        max_drawdown=play["max_drawdown"],
        trades=[DuelTradeResponse(**item) for item in play["changes"]],
    )
