"""Analyse fondamentale d'une action (ANA-02, ADR-007 D15) : comptes annuels et ratios.

Les montants viennent des rapports annuels officiels (10-K, 20-F, ESEF) : `Decimal`, jamais
`float` (CLAUDE.md §9). Les ratios se calculent au cours du moment, converti au besoin dans la
devise des comptes (F-ANA-06 à F-ANA-09).
"""

from dataclasses import dataclass
from datetime import date
from decimal import ROUND_HALF_EVEN, Decimal
from enum import StrEnum

# Précision des ratios renvoyés : 4 décimales (un PER de 15,7612 ; un rendement de 0,0285).
RATIO_PLACES = Decimal("0.0001")


class FundamentalMetric(StrEnum):
    REVENUE = "REVENUE"
    NET_INCOME = "NET_INCOME"
    DILUTED_EPS = "DILUTED_EPS"
    DIVIDEND_PER_SHARE = "DIVIDEND_PER_SHARE"
    FINANCIAL_DEBT = "FINANCIAL_DEBT"
    CASH = "CASH"
    EQUITY = "EQUITY"
    TOTAL_ASSETS = "TOTAL_ASSETS"


class DividendBasis(StrEnum):
    """Ce que désigne le dividende par action publié : chaque société balise le sien."""

    PROPOSED = "PROPOSED"  # proposé au titre de l'exercice (versé l'année suivante)
    PAID = "PAID"  # versé pendant l'exercice
    DECLARED = "DECLARED"  # déclaré pendant l'exercice


@dataclass(frozen=True, slots=True)
class CompanyFigure:
    """Un chiffre d'un rapport annuel, avec sa provenance exacte (concepts XBRL et rapport)."""

    symbol: str
    metric: FundamentalMetric
    fiscal_year: int
    period_end: date
    value: Decimal
    currency: str
    concepts: str
    source: str
    filing_url: str
    dividend_basis: DividendBasis | None = None


@dataclass(frozen=True, slots=True)
class FxRate:
    """Cours d'une paire : `rate` unités de `quote` pour 1 unité de `base`."""

    base: str
    quote: str
    rate: Decimal


def _ratio(value: Decimal) -> Decimal:
    return value.quantize(RATIO_PLACES, rounding=ROUND_HALF_EVEN)


def price_earnings_ratio(price: Decimal, diluted_eps: Decimal) -> Decimal | None:
    """PER (F-ANA-06) = cours / bénéfice par action dilué, dans la même devise.
    Sans bénéfice (BPA nul ou négatif), le PER n'a pas de sens : None."""
    if diluted_eps <= 0:
        return None
    return _ratio(price / diluted_eps)


def dividend_yield(dividend_per_share: Decimal, price: Decimal) -> Decimal:
    """Rendement du dividende (F-ANA-07) = dividende par action / cours (0.0285 = 2,85 %)."""
    return _ratio(dividend_per_share / price)


def net_debt(financial_debt: Decimal, cash: Decimal) -> Decimal:
    """Dette nette (F-ANA-08) = dette financière - trésorerie ; négative : trésorerie nette."""
    return financial_debt - cash


def gearing(net_debt_amount: Decimal, equity: Decimal) -> Decimal | None:
    """Endettement (F-ANA-08) = dette nette / capitaux propres ; None sans capitaux propres."""
    if equity <= 0:
        return None
    return _ratio(net_debt_amount / equity)


def bank_leverage(total_assets: Decimal, equity: Decimal) -> Decimal | None:
    """Levier d'une banque (F-ANA-09) = total de l'actif / capitaux propres : pour une banque,
    les dettes (dépôts, financements) sont l'activité elle-même ; on mesure plutôt combien
    d'actifs chaque euro de fonds propres porte."""
    if equity <= 0:
        return None
    return _ratio(total_assets / equity)


def simple_growth(current: Decimal, previous: Decimal) -> Decimal | None:
    """Croissance sur un an (simpleReturn) = courant / précédent - 1 ; None si le précédent
    n'est pas positif (une « croissance » depuis une perte ne se lit pas)."""
    if previous <= 0:
        return None
    return _ratio(current / previous - 1)


def convert(amount: Decimal, from_currency: str, to_currency: str, pair: FxRate) -> Decimal:
    """Montant converti au cours d'une paire de devises (F-ANA-06) : une paire EUR/USD à 1,1650
    vaut 1,1650 USD pour 1 EUR ; 5,78 USD valent donc 5,78 / 1,1650 = 4,9614 EUR."""
    if (from_currency, to_currency) == (pair.base, pair.quote):
        return amount * pair.rate
    if (from_currency, to_currency) == (pair.quote, pair.base):
        return amount / pair.rate
    raise ValueError(
        f"la paire {pair.base}/{pair.quote} ne convertit pas {from_currency} en {to_currency}"
    )


class RatingAgency(StrEnum):
    SP_GLOBAL = "SP_GLOBAL"
    MOODYS = "MOODYS"
    FITCH = "FITCH"


class RatingOutlook(StrEnum):
    POSITIVE = "POSITIVE"
    STABLE = "STABLE"
    NEGATIVE = "NEGATIVE"
    DEVELOPING = "DEVELOPING"


@dataclass(frozen=True, slots=True)
class IssuerRating:
    """Note à long terme d'un État émetteur, avec la date de la dernière décision publiée."""

    issuer_country: str
    agency: RatingAgency
    rating: str
    outlook: RatingOutlook
    decided_on: date
    source_name: str
    source_url: str


class FactorSide(StrEnum):
    SUPPLY = "SUPPLY"
    DEMAND = "DEMAND"
    STOCKS = "STOCKS"
    FINANCIAL = "FINANCIAL"


@dataclass(frozen=True, slots=True)
class CommodityFactor:
    """Ce qui fait bouger le prix d'une matière première, et la publication à suivre."""

    symbol: str
    position: int
    side: FactorSide
    title: str
    explanation: str
    price_effect: str
    reference_name: str
    reference_url: str
