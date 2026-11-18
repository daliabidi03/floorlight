"""Le risque de crédit du scénario, par le modèle de Vasicek (EXT-140, F-ST-22).

En mots simples :

- la **PD** est la probabilité qu'un emprunteur sain fasse défaut dans l'année ;
- la **PD de départ** vient du bilan publié : le coût du risque divisé par le taux de perte ;
- le scénario ajoute ses propres défauts : ceux que la chaîne de calcul fait entrer en créances
  classées (F-ST-03), rapportés aux encours encore sains ;
- la **perte attendue** est PD x taux de perte x encours sains ;
- le **modèle de Vasicek** (celui de Bâle II pour les banques) relie la PD d'une année à l'état de
  l'économie, résumé par un seul facteur. Il dit à quelle fréquence une année aussi mauvaise que
  le scénario arrive (« une année sur 40 »), et quelle perte n'est dépassée qu'une année sur
  1 000 : le niveau sur lequel Bâle calcule les fonds propres exigés.

Hypothèses, écrites et affichées : la corrélation est celle que Bâle fixe pour les entreprises,
sans l'ajustement de maturité ; le taux de perte est le taux de couverture des créances classées
publié, le même que dans la chaîne (F-ST-04).
"""

import math
from dataclasses import dataclass
from statistics import NormalDist

from app.domain.bank_panel import BankProfile, IndicatorCode
from app.domain.stress_chain import Projection

STANDARD_NORMAL = NormalDist()
# Bâle II, approche notations internes : quantile de la perte couverte par les fonds propres
REGULATORY_CONFIDENCE = 0.999
# Bâle II, corrélation des entreprises : entre 12 % (PD élevée) et 24 % (PD faible)
CORRELATION_LOW = 0.12
CORRELATION_HIGH = 0.24
CORRELATION_DECAY = 50.0
# Bornes de PD : 0,03 % (plancher de Bâle) et 99,9 % (au-delà, la loi normale inverse explose)
PD_FLOOR = 0.0003
PD_CEILING = 0.999
# Au-delà d'une année sur un million, la fréquence n'a plus de sens (et JSON ne sait pas l'infini)
MAX_RETURN_PERIOD_YEARS = 1_000_000.0


@dataclass(frozen=True)
class CreditYear:
    year: int
    # Probabilité de défaut de l'année, et la perte attendue en millions de dinars
    probability_of_default: float
    expected_loss: float
    # « Une année sur N » : la fréquence d'une année au moins aussi mauvaise (Vasicek)
    return_period_years: float


@dataclass(frozen=True)
class CreditRisk:
    bank_code: str
    through_the_cycle_pd: float
    loss_given_default: float
    correlation: float
    performing_exposure: float
    # La perte attendue sans choc, et celle qu'une année sur 1 000 seulement dépasse (Bâle)
    baseline_expected_loss: float
    regulatory_quantile_loss: float
    years: list[CreditYear]


def basel_correlation(probability_of_default: float) -> float:
    """La corrélation des entreprises de Bâle II, décroissante avec la PD."""
    weight = (1 - math.exp(-CORRELATION_DECAY * probability_of_default)) / (
        1 - math.exp(-CORRELATION_DECAY)
    )
    return CORRELATION_LOW * weight + CORRELATION_HIGH * (1 - weight)


def _bounded(probability: float) -> float:
    return min(max(probability, PD_FLOOR), PD_CEILING)


def conditional_pd(through_the_cycle_pd: float, correlation: float, quantile: float) -> float:
    """Vasicek : la PD d'une année dont l'économie est au quantile `quantile` des pires années."""
    numerator = STANDARD_NORMAL.inv_cdf(_bounded(through_the_cycle_pd)) + math.sqrt(
        correlation
    ) * STANDARD_NORMAL.inv_cdf(quantile)
    return STANDARD_NORMAL.cdf(numerator / math.sqrt(1 - correlation))


def return_period(through_the_cycle_pd: float, correlation: float, stressed_pd: float) -> float:
    """L'inverse de Vasicek : une année avec cette PD arrive une fois tous les N ans."""
    quantile_score = (
        math.sqrt(1 - correlation) * STANDARD_NORMAL.inv_cdf(_bounded(stressed_pd))
        - STANDARD_NORMAL.inv_cdf(_bounded(through_the_cycle_pd))
    ) / math.sqrt(correlation)
    tail = 1 - STANDARD_NORMAL.cdf(quantile_score)
    return min(1 / tail, MAX_RETURN_PERIOD_YEARS) if tail > 0 else MAX_RETURN_PERIOD_YEARS


def through_the_cycle_pd(profile: BankProfile) -> tuple[float, float]:
    """La PD de départ et le taux de perte, lus dans le bilan : coût du risque ÷ taux de perte."""
    loss_given_default = profile.npl_reserves / profile.npl_amount
    cost_of_risk = profile.provisions / profile.exposures
    return _bounded(cost_of_risk / loss_given_default), loss_given_default


def credit_risk(projection: Projection) -> CreditRisk:
    """F-ST-22 : PD, perte attendue et fréquence de chaque année du scénario."""
    profile = projection.bank.profile
    pd_start, lgd = through_the_cycle_pd(profile)
    correlation = basel_correlation(pd_start)
    npl_before = projection.start[IndicatorCode.NPL_RATIO]
    performing = profile.exposures * (1 - npl_before)
    years = []
    for result in projection.years:
        npl_after = result.indicators[IndicatorCode.NPL_RATIO]
        # Les défauts ajoutés par le scénario, rapportés aux encours encore sains
        added = max(0.0, npl_after - npl_before) / max(1 - npl_before, PD_FLOOR)
        stressed = _bounded(pd_start + added)
        exposure = profile.exposures * (1 - npl_before)
        years.append(
            CreditYear(
                year=result.year,
                probability_of_default=stressed,
                expected_loss=stressed * lgd * exposure,
                return_period_years=return_period(pd_start, correlation, stressed),
            )
        )
        npl_before = npl_after
    quantile_pd = conditional_pd(pd_start, correlation, REGULATORY_CONFIDENCE)
    return CreditRisk(
        bank_code=projection.bank.code,
        through_the_cycle_pd=pd_start,
        loss_given_default=lgd,
        correlation=correlation,
        performing_exposure=performing,
        baseline_expected_loss=pd_start * lgd * performing,
        regulatory_quantile_loss=quantile_pd * lgd * performing,
        years=years,
    )
