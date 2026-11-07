"""Le filtre de conformité islamique (EXT-05, EXT-17, F-EXT-10) : seuils de la norme 21 de l'AAOIFI.

Un filtre pédagogique, hypothèse à valider par l'encadrant : il ne remplace pas l'avis d'un comité
de charia. Il ne conclut que sur ce que la base sait : sans bilan, il dit « non évalué », jamais
« conforme », et un critère sans donnée est dit « non mesuré ».
"""

from dataclasses import dataclass
from decimal import Decimal
from enum import StrEnum

from app.domain.instrument import AssetClass
from app.domain.sector_taxonomy import Sector

DEFAULT_MAX_SHARE = Decimal("0.30")
DEFAULT_MAX_NON_COMPLIANT_REVENUE_SHARE = Decimal("0.05")
MIN_THRESHOLD = Decimal("0.05")
MAX_THRESHOLD = Decimal("0.50")
MIN_REVENUE_THRESHOLD = Decimal("0.01")
MAX_REVENUE_THRESHOLD = Decimal("0.20")


class Verdict(StrEnum):
    COMPLIANT = "COMPLIANT"
    NON_COMPLIANT = "NON_COMPLIANT"
    NOT_ASSESSED = "NOT_ASSESSED"


@dataclass(frozen=True, slots=True)
class ScreeningThresholds:
    """Seuils stricts : dette et liquidités en part de la capitalisation (0,30 = 30 %), revenus non
    conformes en part du chiffre d'affaires. Atteindre un seuil, c'est déjà le dépasser."""

    max_debt_share: Decimal = DEFAULT_MAX_SHARE
    max_cash_share: Decimal = DEFAULT_MAX_SHARE
    max_non_compliant_revenue_share: Decimal = DEFAULT_MAX_NON_COMPLIANT_REVENUE_SHARE

    def __post_init__(self) -> None:
        for share in (self.max_debt_share, self.max_cash_share):
            if not MIN_THRESHOLD <= share <= MAX_THRESHOLD:
                raise ValueError("Un seuil se règle entre 5 % et 50 %")
        revenue = self.max_non_compliant_revenue_share
        if not MIN_REVENUE_THRESHOLD <= revenue <= MAX_REVENUE_THRESHOLD:
            raise ValueError("Le seuil de revenus non conformes se règle entre 1 % et 20 %")


@dataclass(frozen=True, slots=True)
class CompanyBalance:
    """Montants dans une même devise. La part de revenus non conformes est inconnue tant que les
    rapports importés ne la donnent pas."""

    debt: Decimal
    cash: Decimal
    market_cap: Decimal
    non_compliant_revenue_share: Decimal | None = None


@dataclass(frozen=True, slots=True)
class Screening:
    verdict: Verdict
    reason: str
    debt_share: Decimal | None = None
    cash_share: Decimal | None = None
    non_compliant_revenue_share: Decimal | None = None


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
    revenue_share = balance.non_compliant_revenue_share
    if debt_share >= thresholds.max_debt_share:
        reason = "La dette atteint le seuil, en part de la capitalisation."
    elif cash_share >= thresholds.max_cash_share:
        reason = "Les liquidités atteignent le seuil, en part de la capitalisation."
    elif revenue_share is not None and revenue_share >= thresholds.max_non_compliant_revenue_share:
        reason = "Les revenus non conformes atteignent le seuil."
    else:
        return Screening(
            Verdict.COMPLIANT,
            _compliant_reason(revenue_share),
            debt_share,
            cash_share,
            revenue_share,
        )
    return Screening(Verdict.NON_COMPLIANT, reason, debt_share, cash_share, revenue_share)


def _compliant_reason(revenue_share: Decimal | None) -> str:
    if revenue_share is None:
        return "Activité et bilan sous les seuils ; revenus non conformes non mesurés."
    return "Activité, bilan et revenus sous les seuils."
