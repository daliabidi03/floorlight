"""Les échanges du filtre de conformité islamique (EXT-05)."""

from decimal import Decimal

from pydantic import Field

from app.domain.islamic_screening import MAX_THRESHOLD, MIN_THRESHOLD, Verdict
from app.schemas.catalogue import CamelModel

MAX_SCREENED = 100
NOTICE = (
    "Filtre pédagogique inspiré de la norme 21 de l'AAOIFI, à valider avec l'encadrant : il ne "
    "remplace pas l'avis d'un comité de charia. Il ne distingue pas les banques islamiques au sein "
    "du secteur financier, et il ne mesure pas la part de revenus non conformes, absente des "
    "rapports importés."
)


class ScreeningRequest(CamelModel):
    symbols: list[str] = Field(max_length=MAX_SCREENED)


class ScreenedInstrumentResponse(CamelModel):
    symbol: str
    name: str
    verdict: Verdict
    reason: str
    debt_share: float | None = Field(
        default=None, description="Dette / capitalisation calculée à partir du rapport annuel"
    )
    cash_share: float | None = Field(
        default=None, description="Liquidités / capitalisation calculée"
    )
    fiscal_year: int | None = Field(default=None, description="L'année du rapport lu")


class ScreeningResponse(CamelModel):
    instruments: list[ScreenedInstrumentResponse]
    max_debt_share: Decimal
    max_cash_share: Decimal
    notice: str = NOTICE


class ScreeningThresholdsBody(CamelModel):
    max_debt_share: Decimal = Field(ge=MIN_THRESHOLD, le=MAX_THRESHOLD)
    max_cash_share: Decimal = Field(ge=MIN_THRESHOLD, le=MAX_THRESHOLD)
