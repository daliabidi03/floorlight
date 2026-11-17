"""La liquidité sous stress : LCR et ratio crédits / dépôts (EXT-140, F-ST-24).

**LCR** (liquidity coverage ratio, Bâle III) : actifs liquides de haute qualité ÷ sorties nettes
de trésorerie sur 30 jours ; plancher de 100 %. La BCT ne publie qu'un LCR pour tout le secteur :
252,8 % en décembre 2025. On le prend comme point de départ du groupe des banques
conventionnelles, et on le fait évoluer comme ses deux termes dans la chaîne de calcul :

    LCR(t) = LCR(0) x [actifs liquides(t) / actifs liquides(0)] / [dépôts(t) / dépôts(0)]

Les sorties à 30 jours sont proportionnelles aux dépôts (taux de fuite de Bâle III appliqués à
un passif dont la composition ne change pas). C'est une valeur **calculée** à partir d'une donnée
officielle (règle 19). Aucun LCR n'est publié pour les banques islamiques ni pour une banque
fictive : rien n'est inventé à leur place.

**NSFR** (ratio de financement stable net) : la Tunisie ne l'applique pas ; la BCT suit à la place
le ratio crédits / dépôts, avec une cible de 120 % (circulaire n° 2018-10). On le calcule pour
chaque banque sur son bilan, et il monte quand les dépôts partent.
"""

from dataclasses import dataclass

from app.domain.bank_panel import IndicatorCode, deposits_of
from app.domain.stress_chain import Projection

# BCT, Rapport annuel sur la supervision bancaire 2025, p. 57 (tableaux 22 et 23)
SECTOR_LCR_DECEMBER_2025 = 2.528
LCR_FLOOR = 1.0
LOAN_TO_DEPOSIT_TARGET = 1.20
PERCENT = 100.0
# Le seul groupe dont le LCR de départ se lit dans une publication : le secteur conventionnel
PUBLISHED_LCR_STARTS = {"CONVENTIONAL-SECTOR": SECTOR_LCR_DECEMBER_2025}


@dataclass(frozen=True)
class LiquidityYear:
    year: int
    lcr: float | None
    loan_to_deposit: float


@dataclass(frozen=True)
class BankLiquidity:
    bank_code: str
    # `None` : aucun LCR publié pour cette banque ou ce groupe
    lcr_start: float | None
    loan_to_deposit_start: float
    years: list[LiquidityYear]
    lowest_lcr: float | None
    highest_loan_to_deposit: float


def _liquid_and_deposits(projection: Projection) -> list[tuple[float, float]]:
    """Actifs liquides et dépôts de chaque année, retrouvés depuis le ratio de la chaîne.

    La même sortie O quitte les actifs liquides et les dépôts (F-ST-08) : le ratio vaut
    r = (L0 - O) / (D0 - O), d'où O = (L0 - r x D0) / (1 - r).
    """
    profile = projection.bank.profile
    liquid_start = profile.liquid_assets
    deposits_start = deposits_of(profile)
    pairs = []
    for result in projection.years:
        ratio = result.indicators[IndicatorCode.LIQUIDITY_RATIO]
        outflow = (liquid_start - ratio * deposits_start) / (1 - ratio)
        pairs.append((max(0.0, liquid_start - outflow), deposits_start - outflow))
    return pairs


def liquidity_under_stress(projection: Projection, lcr_start: float | None) -> BankLiquidity:
    """F-ST-24 : LCR (si un départ est publié) et ratio crédits / dépôts, année par année."""
    profile = projection.bank.profile
    deposits_start = deposits_of(profile)
    liquid_start = profile.liquid_assets
    loan_to_deposit_start = profile.financing / deposits_start
    years = []
    for result, (liquid, deposits) in zip(
        projection.years, _liquid_and_deposits(projection), strict=True
    ):
        lcr = (
            None
            if lcr_start is None
            else lcr_start * (liquid / liquid_start) / (deposits / deposits_start)
        )
        years.append(LiquidityYear(result.year, lcr, profile.financing / deposits))
    lcrs = [year.lcr for year in years if year.lcr is not None]
    return BankLiquidity(
        bank_code=projection.bank.code,
        lcr_start=lcr_start,
        loan_to_deposit_start=loan_to_deposit_start,
        years=years,
        lowest_lcr=min([lcr_start, *lcrs]) if lcr_start is not None else None,
        highest_loan_to_deposit=max(
            [loan_to_deposit_start, *(year.loan_to_deposit for year in years)]
        ),
    )
