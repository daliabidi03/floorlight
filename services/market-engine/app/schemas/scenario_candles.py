"""Contrat des chandeliers d'une partie (EXT-82, F-SCN-05) : prix en décimal, base 100."""

from datetime import date
from decimal import Decimal

from pydantic import Field

from app.schemas.catalogue import CamelModel
from app.services.scenario_service import RunCandles

REAL_METHOD = (
    "Vraies bougies journalières de chaque actif, ramenées à 100 le premier jour comme ses "
    "clôtures (F-SCN-04) ; un jour où sa place était fermée, la dernière clôture connue."
)
SIMULATED_METHOD = (
    "Chaque bougie s'ouvre sur la clôture précédente et se ferme sur la clôture de la séance ; "
    "le plus haut et le plus bas viennent d'un chemin tiré entre les deux, à la volatilité de la "
    "phase (pont brownien, F-SCN-05)."
)


class ScenarioCandleResponse(CamelModel):
    open: Decimal
    high: Decimal
    low: Decimal
    close: Decimal


class SessionCandlesResponse(CamelModel):
    session: int = Field(description="1 : la première séance jouée")
    day: date | None = Field(description="Le jour réel de la séance, pour une crise rejouée")
    candles: dict[str, ScenarioCandleResponse] = Field(description="La bougie de chaque actif")


class RunCandlesResponse(CamelModel):
    is_real: bool = Field(description="Vraies bougies (crise réelle) ou bougies calculées")
    method: str = Field(description="Comment les bougies sont obtenues")
    sessions: list[SessionCandlesResponse] = Field(description="Les séances jouées seulement")


def to_run_candles_response(view: RunCandles) -> RunCandlesResponse:
    return RunCandlesResponse(
        is_real=view.is_real,
        method=REAL_METHOD if view.is_real else SIMULATED_METHOD,
        sessions=[
            SessionCandlesResponse(
                session=index,
                day=day,
                candles={
                    code: ScenarioCandleResponse(
                        open=candle.open, high=candle.high, low=candle.low, close=candle.close
                    )
                    for code, candle in row.items()
                },
            )
            for index, (day, row) in enumerate(zip(view.days, view.candles, strict=True), start=1)
        ],
    )
