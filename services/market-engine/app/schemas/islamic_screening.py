"""Les échanges du filtre de conformité islamique (EXT-05)."""

from decimal import Decimal

from pydantic import Field

from app.domain.islamic_screening import (
    MAX_REVENUE_THRESHOLD,
    MAX_THRESHOLD,
    MIN_REVENUE_THRESHOLD,
    MIN_THRESHOLD,
    Verdict,
)
from app.schemas.catalogue import CamelModel

MAX_SCREENED = 100
NOTICE = (
    "Seuils repris de la norme de charia n° 21 de l'AAOIFI : ce filtre pédagogique ne remplace pas "
    "l'avis d'un comité de charia. Il ne distingue pas les banques islamiques au sein du secteur "
    "financier. Les liquidités lues sont la trésorerie et ses équivalents du rapport annuel : les "
    "placements à intérêt n'y sont pas isolés. La part de revenus non conformes n'est pas dans les "
    "rapports importés : ce critère est non mesuré, pas réputé rempli."
)
ASSUMPTION = "Hypothèse à valider par l'encadrant"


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
    non_compliant_revenue_share: float | None = Field(
        default=None, description="Revenus non conformes / chiffre d'affaires ; absent : non mesuré"
    )
    fiscal_year: int | None = Field(default=None, description="L'année du rapport lu")


class ScreeningResponse(CamelModel):
    instruments: list[ScreenedInstrumentResponse]
    max_debt_share: Decimal
    max_cash_share: Decimal
    max_non_compliant_revenue_share: Decimal
    notice: str = NOTICE
    assumption: str = ASSUMPTION


class ScreeningThresholdsBody(CamelModel):
    max_debt_share: Decimal = Field(ge=MIN_THRESHOLD, le=MAX_THRESHOLD)
    max_cash_share: Decimal = Field(ge=MIN_THRESHOLD, le=MAX_THRESHOLD)
    max_non_compliant_revenue_share: Decimal = Field(
        ge=MIN_REVENUE_THRESHOLD, le=MAX_REVENUE_THRESHOLD
    )
