"""Le filtre de conformité islamique (EXT-05, F-EXT-10), inspiré de la norme 21 de l'AAOIFI.

Un filtre pédagogique, à valider avec l'encadrant : il ne remplace pas l'avis d'un comité de charia.
Il ne conclut que sur ce que la base sait : sans bilan, il dit « non évalué », jamais « conforme ».
"""

from dataclasses import dataclass
from decimal import Decimal
from enum import StrEnum

from app.domain.instrument import AssetClass
from app.domain.sector_taxonomy import Sector

DEFAULT_MAX_SHARE = Decimal("0.30")
MIN_THRESHOLD = Decimal("0.05")
MAX_THRESHOLD = Decimal("0.50")


class Verdict(StrEnum):
    COMPLIANT = "COMPLIANT"
    NON_COMPLIANT = "NON_COMPLIANT"
    NOT_ASSESSED = "NOT_ASSESSED"


@dataclass(frozen=True, slots=True)
class ScreeningThresholds:
    """Dette et liquidités, en part de la capitalisation boursière (0,30 = 30 %)."""

    max_debt_share: Decimal = DEFAULT_MAX_SHARE
    max_cash_share: Decimal = DEFAULT_MAX_SHARE

    def __post_init__(self) -> None:
        for share in (self.max_debt_share, self.max_cash_share):
            if not MIN_THRESHOLD <= share <= MAX_THRESHOLD:
                raise ValueError("Un seuil se règle entre 5 % et 50 %")


@dataclass(frozen=True, slots=True)
class CompanyBalance:
    """Montants dans une même devise."""

    debt: Decimal
    cash: Decimal
    market_cap: Decimal


@dataclass(frozen=True, slots=True)
class Screening:
    verdict: Verdict
    reason: str
    debt_share: Decimal | None = None
    cash_share: Decimal | None = None


def screen(
    asset_class: AssetClass,
    sector: Sector | None,
    balance: CompanyBalance | None,
    thresholds: ScreeningThresholds,
) -> Screening:
    if asset_class is AssetClass.BOND:
        return Screening(Verdict.NON_COMPLIANT, "Une obligation classique verse un intérêt.")
    if asset_class is not AssetClass.EQUITY:
        return Screening(Verdict.NOT_ASSESSED, "Le filtre porte sur les actions.")
    if sector is Sector.FINANCIALS:
        return Screening(
            Verdict.NON_COMPLIANT, "Banque ou assurance : activité fondée sur l'intérêt."
        )
    if sector is None:
        return Screening(Verdict.NOT_ASSESSED, "Le secteur de cette société n'est pas connu.")
    if balance is None or balance.market_cap <= 0:
        return Screening(Verdict.NOT_ASSESSED, "Pas de bilan assez récent dans la base.")
    return _screen_balance(balance, thresholds)


def _screen_balance(balance: CompanyBalance, thresholds: ScreeningThresholds) -> Screening:
    debt_share = balance.debt / balance.market_cap
    cash_share = balance.cash / balance.market_cap
    if debt_share > thresholds.max_debt_share:
        return Screening(
            Verdict.NON_COMPLIANT,
            "La dette dépasse le seuil, en part de la capitalisation.",
            debt_share,
            cash_share,
        )
    if cash_share > thresholds.max_cash_share:
        return Screening(
            Verdict.NON_COMPLIANT,
            "Les liquidités dépassent le seuil, en part de la capitalisation.",
            debt_share,
            cash_share,
        )
    return Screening(
        Verdict.COMPLIANT, "Activité et bilan dans les seuils.", debt_share, cash_share
    )
