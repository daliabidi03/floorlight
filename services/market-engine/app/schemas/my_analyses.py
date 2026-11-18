"""Schéma de `GET /my-analyses` : mes analyses du moteur de marché, en une lecture (ADR-094)."""

from pydantic import Field

from app.schemas.backtests import BacktestSummaryResponse, JobResponse
from app.schemas.catalogue import CamelModel
from app.schemas.pairs_backtests import PairsBacktestSummaryResponse
from app.schemas.strategy_studies import StudySummaryResponse

WITHOUT_STRATEGIES = "null sans la permission de lancer des stratégies (strategy:run)"


class MyMarketAnalysesResponse(CamelModel):
    backtests: list[BacktestSummaryResponse] | None = Field(
        description=f"Mes backtests, comme `GET /backtests` ; {WITHOUT_STRATEGIES}"
    )
    strategy_studies: list[StudySummaryResponse] | None = Field(
        description=f"Mes tests de robustesse, comme `GET /strategy-studies` ; {WITHOUT_STRATEGIES}"
    )
    pairs_backtests: list[PairsBacktestSummaryResponse] | None = Field(
        description=f"Mes backtests de paires, comme `GET /pairs-backtests` ; {WITHOUT_STRATEGIES}"
    )
    jobs: list[JobResponse] = Field(description="Mes calculs longs, comme `GET /jobs`")
