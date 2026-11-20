"""Tout dire sur la page même (EXT-137) : comment on arrive au résultat, avec un exemple chiffré, et
pourquoi ces banques, ces seuils, ces chocs.

L'exemple n'est pas écrit à la main : il est calculé, ici, par la même chaîne que les stress tests,
sur les banques conventionnelles tunisiennes et la récession au niveau « Modéré ». Si un chiffre de
départ change, l'exemple suit.
"""

from dataclasses import dataclass

from app.domain.bank_panel import Bank, IndicatorCode
from app.domain.stress_chain import CreditSensitivity, project
from app.domain.stress_scenarios import RECESSION, ShockVariable

PERCENT = 100.0
NARROW_NO_BREAK_SPACE = "\u202f"
BCT_MINIMUM = 0.10


@dataclass(frozen=True)
class CalculationStep:
    """Une étape, de la donnée brute au verdict : sa formule et, pour l'exemple, son chiffre."""

    title: str
    formula: str
    explanation: str
    example: str


@dataclass(frozen=True)
class WhyAnswer:
    question: str
    answer: str
    sources: tuple[str, ...]


def _number(value: float, digits: int = 1) -> str:
    return f"{value:,.{digits}f}".replace(",", NARROW_NO_BREAK_SPACE).replace(".", ",")


def _rate(value: float, digits: int = 1) -> str:
    return f"{_number(value * PERCENT, digits)}{NARROW_NO_BREAK_SPACE}%"


def _millions(value: float) -> str:
    return f"{_number(value, 0)}{NARROW_NO_BREAK_SPACE}MDT"


def worked_example(bank: Bank, sensitivity: CreditSensitivity) -> list[CalculationStep]:
    """Les six étapes du calcul, chiffrées sur la première année de la récession « Modéré »."""
    profile = bank.profile
    projection = project(bank, RECESSION, sensitivity)
    first = projection.years[0]
    start = projection.start
    npl_before = start[IndicatorCode.NPL_RATIO]
    npl_after = first.indicators[IndicatorCode.NPL_RATIO]
    coverage = profile.npl_reserves / profile.npl_amount
    new_bad_loans = (npl_after - npl_before) * profile.exposures
    solvency_after = first.indicators[IndicatorCode.SOLVENCY_RATIO]
    lowest = min(year.indicators[IndicatorCode.SOLVENCY_RATIO] for year in projection.years)
    unemployment = RECESSION.value(ShockVariable.UNEMPLOYMENT, 0)
    growth = RECESSION.value(ShockVariable.GDP_GROWTH, 0)
    verdict = "résiste" if lowest >= BCT_MINIMUM else "passe sous le minimum : fragile"
    return [
        CalculationStep(
            "La donnée brute",
            "solvabilité = fonds propres / actifs pondérés",
            "Les bilans de fin 2024 publiés par la BCT donnent le point de départ.",
            f"{_millions(profile.equity)} / {_millions(profile.risk_weighted_assets)} = "
            f"{_rate(start[IndicatorCode.SOLVENCY_RATIO])}",
        ),
        CalculationStep(
            "Le scénario",
            "écart de chaque variable à sa trajectoire de base, année par année",
            "La récession, niveau « Modéré », première année.",
            f"croissance {_number(growth)} point, chômage +{_number(unemployment)} point",
        ),
        CalculationStep(
            "Les impayés",
            "créances classées(t) = créances classées(t-1) x exp(b_PIB x dPIB + b_chômage x "
            "dchômage) + choc direct",
            "Les sensibilités b sont estimées sur 400 banques américaines, 2001 à 2025.",
            f"{_rate(npl_before)} -> {_rate(npl_after)} des engagements",
        ),
        CalculationStep(
            "La perte de crédit",
            "perte = nouveaux impayés x taux de perte",
            "Le taux de perte est la couverture publiée des créances classées.",
            f"{_millions(new_bad_loans)} x {_rate(coverage, 0)} = {_millions(first.losses.credit)}",
        ),
        CalculationStep(
            "Les fonds propres",
            "fonds propres(t) = fonds propres(t-1) - pertes + écart de marge",
            "Bilan statique, comme le test de l'EBA : seul l'écart au résultat normal compte.",
            f"{_millions(profile.equity)} -> {_millions(first.equity)} ; solvabilité "
            f"{_rate(solvency_after)}",
        ),
        CalculationStep(
            "Le verdict",
            "fragile si la solvabilité au plus bas < 10 % (BCT) ou la liquidité sous son seuil",
            "Le minimum de la circulaire BCT n° 2018-06 ; on regarde le point le plus bas.",
            f"au plus bas {_rate(lowest)} : la banque {verdict}",
        ),
    ]


WHY_ANSWERS = (
    WhyAnswer(
        "Pourquoi ces banques ?",
        "De vraies banques seulement : les banques tunisiennes cotées, chiffre par chiffre depuis "
        "leurs états financiers, les deux groupes publiés par la BCT (les 19 banques "
        "conventionnelles, les 3 banques islamiques), les banques du stress test de l'EBA, et, "
        "pour se situer, les résultats publiés par l'EBA, la Réserve fédérale et la Banque "
        "d'Angleterre : aucune n'est choisie à la main.",
        (
            "BCT, rapport sur la supervision bancaire 2024",
            "CMF, états financiers 2024 des banques cotées",
            "EBA 2025",
            "Réserve fédérale 2026",
            "Banque d'Angleterre 2025",
        ),
    ),
    WhyAnswer(
        "Pourquoi 10 % de solvabilité ?",
        "C'est le minimum de la BCT (circulaire n° 2018-06). Bâle III fixe 8 % de fonds propres "
        "totaux plus un coussin de 2,5 points : 10,5 %. Les autres seuils de couleur sont des "
        "repères de lecture, dits comme tels.",
        ("BCT, circulaire n° 2018-06", "Comité de Bâle, Bâle III (2010, révisé 2017)"),
    ),
    WhyAnswer(
        "Pourquoi un LCR de 100 % et des crédits sous 120 % des dépôts ?",
        "Le LCR de Bâle III doit rester au-dessus de 100 % ; la BCT publie celui du secteur "
        "(252,8 % en décembre 2025). La Tunisie n'applique pas le NSFR : la BCT suit le ratio "
        "crédits / dépôts, avec une cible de 120 % (circulaire n° 2018-10).",
        ("BCT, rapport sur la supervision bancaire 2025, p. 57", "Comité de Bâle, LCR (2013)"),
    ),
    WhyAnswer(
        "Pourquoi ces chocs, et ces trois niveaux ?",
        "Les huit scénarios sont écrits par l'équipe, en ordres de grandeur. « Sévère » double les "
        "chocs : la récession atteint alors +6 points de chômage et -12 points de croissance en "
        "trois ans, comme l'adverse de l'EBA 2025 et le sévèrement adverse de la Fed 2026. "
        "« Faible » les divise par deux.",
        ("EBA et ESRB, scénario 2025", "Réserve fédérale, scénarios 2026"),
    ),
    WhyAnswer(
        "Pourquoi le modèle de Vasicek ?",
        "C'est celui de Bâle II pour le risque de crédit : il relie la probabilité de défaut d'une "
        "année à l'état de l'économie et dit à quelle fréquence une année aussi mauvaise arrive.",
        ("Comité de Bâle, note explicative sur les pondérations NI (2005)",),
    ),
)
