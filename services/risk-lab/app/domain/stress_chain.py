"""La chaîne de calcul d'un stress test (ST-MDL-01 à 05, ADR-037 D4, F-ST-03 à 09).

Scénario → créances classées → pertes de crédit, de marché, de revenus → partage des pertes →
fonds propres. Le bilan reste statique : sans choc, chaque indicateur garde sa valeur de départ.
Une banque islamique n'a pas de gap de taux : elle paie le risque commercial déplacé, et ses
titulaires de dépôts participatifs absorbent une part des pertes (ADR-003, M1 à M7).
"""

import math
from dataclasses import dataclass, replace

from app.domain.bank_panel import (
    Bank,
    BankProfile,
    BankType,
    IndicatorCode,
    deposits_of,
    indicators_of,
)
from app.domain.stress_scenarios import Scenario, ShockVariable

PERCENT = 100.0


@dataclass(frozen=True)
class CreditSensitivity:
    """De combien le ratio de créances classées varie, en relatif, par point de choc."""

    gdp_growth: float
    unemployment: float
    policy_rate: float


@dataclass(frozen=True)
class StressParameters:
    """Les hypothèses de modélisation : aucune n'est publiée, toutes sont affichées (ADR-037 D4)."""

    # M5 : duration modifiée des titres, en années
    securities_duration: float = 3.0
    # M1 : passif refixé en plus de l'actif dans l'année, en part du total actif
    repricing_gap: float = 0.05
    # M1 : part d'une hausse de taux reversée aux titulaires de dépôts participatifs
    displaced_commercial_risk: float = 0.5
    # M3 : part du risque des dépôts participatifs restée à la banque (IFSB, alpha)
    alpha: float = 0.35
    # M7 : retraits des dépôts par point de croissance perdu, puis des dépôts participatifs
    # par point de taux au-dessus de ce que la banque leur reverse
    deposit_outflow_per_point: float = 0.005
    participatory_outflow_per_point: float = 0.02
    # Part des titres en actions, chez une banque conventionnelle
    equity_share_of_securities: float = 0.10
    # M2 : part de la valeur d'un bien loué exposée à sa baisse
    residual_value_share: float = 0.30
    # Retraits de dépôts (ADR-095 D3) : décote des titres vendus en urgence quand les actifs
    # liquides ne suffisent plus à payer les retraits
    fire_sale_haircut: float = 0.10


@dataclass(frozen=True)
class YearLosses:
    """ST-MDL-03, en millions de dinars, pour une année."""

    credit: float
    market: float
    revenue: float
    # Ce que les titulaires de dépôts participatifs absorbent à la place de la banque
    absorbed_by_depositors: float
    displaced_commercial_risk: float


@dataclass(frozen=True)
class YearResult:
    year: int
    indicators: dict[IndicatorCode, float]
    losses: YearLosses
    equity: float
    net_income: float


@dataclass(frozen=True)
class Projection:
    bank: Bank
    scenario: Scenario
    start: dict[IndicatorCode, float]
    years: list[YearResult]


@dataclass(frozen=True)
class _State:
    npl_ratio: float
    equity: float
    liquid_assets: float
    deposits: float
    participatory_deposits: float


def next_npl_ratio(
    previous: float,
    scenario: Scenario,
    year: int,
    sensitivity: CreditSensitivity,
) -> float:
    """F-ST-03 : le ratio suit le chômage, la croissance et les taux, plus le choc direct."""
    unemployment_change = scenario.value(ShockVariable.UNEMPLOYMENT, year) - (
        scenario.value(ShockVariable.UNEMPLOYMENT, year - 1) if year > 0 else 0.0
    )
    rate_change = scenario.value(ShockVariable.POLICY_RATE, year) - (
        scenario.value(ShockVariable.POLICY_RATE, year - 1) if year > 0 else 0.0
    )
    pressure = (
        sensitivity.gdp_growth * scenario.value(ShockVariable.GDP_GROWTH, year)
        + sensitivity.unemployment * unemployment_change
        + sensitivity.policy_rate * rate_change
    )
    added = scenario.value(ShockVariable.DEFAULT_RATE, year) / PERCENT
    return min(previous * math.exp(pressure) + added, 1.0)


def _drop(scenario: Scenario, variable: ShockVariable, year: int) -> float:
    """La baisse d'une valeur, en part ; une hausse ne rapporte rien (par prudence)."""
    return max(0.0, -scenario.value(variable, year)) / PERCENT


def _new_drop(scenario: Scenario, variable: ShockVariable, year: int) -> float:
    """Ce qui s'ajoute à la baisse cette année : une perte déjà prise ne se reprend pas."""
    worst_before = max((_drop(scenario, variable, earlier) for earlier in range(year)), default=0.0)
    return max(0.0, _drop(scenario, variable, year) - worst_before)


def _rate_rise(scenario: Scenario, year: int) -> float:
    """La hausse nouvelle du taux, en part ; les titres ne perdent qu'une fois."""
    level = scenario.value(ShockVariable.POLICY_RATE, year)
    highest = max(
        (scenario.value(ShockVariable.POLICY_RATE, earlier) for earlier in range(year)),
        default=0.0,
    )
    return max(0.0, level - max(highest, 0.0)) / PERCENT


def credit_loss(
    profile: BankProfile, npl_before: float, npl_after: float, scenario: Scenario, year: int
) -> float:
    """F-ST-04 (M2) : nouveaux impayés fois taux de perte, garanties dépréciées sur le stock."""
    coverage = profile.npl_reserves / profile.npl_amount
    collateral_drop = _drop(scenario, ShockVariable.COLLATERAL_VALUE, year)
    loss_rate = min(coverage * (1 + collateral_drop), 1.0)
    new_bad_loans = max(0.0, npl_after - npl_before) * profile.exposures
    stock = npl_before * profile.exposures
    extra = stock * coverage * _new_drop(scenario, ShockVariable.COLLATERAL_VALUE, year)
    return new_bad_loans * loss_rate + extra


def market_loss(
    profile: BankProfile,
    bank_type: BankType,
    scenario: Scenario,
    year: int,
    parameters: StressParameters,
) -> float:
    """F-ST-05 (M2, M5) : titres par la duration, actions et financements participatifs."""
    bonds = profile.securities * parameters.securities_duration * _rate_rise(scenario, year)
    fall = _new_drop(scenario, ShockVariable.EQUITY_MARKET, year)
    if bank_type is BankType.ISLAMIC:
        leased = (
            profile.ijara
            * parameters.residual_value_share
            * _new_drop(scenario, ShockVariable.COLLATERAL_VALUE, year)
        )
        return bonds + profile.equity_like_financing * fall + leased
    return bonds + profile.securities * parameters.equity_share_of_securities * fall


def _margin_change(
    profile: BankProfile,
    bank_type: BankType,
    scenario: Scenario,
    year: int,
    parameters: StressParameters,
) -> float:
    """F-ST-06 (M1) : conventionnelle, le gap ; islamique, la part reversée aux titulaires."""
    rate = max(0.0, scenario.value(ShockVariable.POLICY_RATE, year)) / PERCENT
    if bank_type is BankType.ISLAMIC:
        return -(parameters.displaced_commercial_risk * profile.participatory_deposits * rate)
    return -(parameters.repricing_gap * profile.total_assets * rate)


def shared_loss(
    loss: float, profile: BankProfile, parameters: StressParameters
) -> tuple[float, float]:
    """F-ST-07 (M3) : la perte restée à la banque, et celle des titulaires de dépôts participatifs.

    La part des financements payée par ces dépôts est à leur charge, sauf la part alpha.
    """
    funded_share = min(profile.participatory_deposits / profile.financing, 1.0)
    absorbed = loss * funded_share * (1 - parameters.alpha)
    return loss - absorbed, absorbed


def _outflows(
    state: _State,
    scenario: Scenario,
    year: int,
    parameters: StressParameters,
) -> tuple[float, float]:
    """F-ST-08 (M7) : les retraits de l'année, sur tous les dépôts et sur les participatifs.

    Un choc de retraits (F-ST-25, ADR-095 D3) s'ajoute : une part des dépôts quitte la banque
    dans l'année, quelle que soit l'économie (une ruée, comme en mars 2023).
    """
    lost_growth = max(0.0, -scenario.value(ShockVariable.GDP_GROWTH, year))
    rate_gap = max(0.0, scenario.value(ShockVariable.POLICY_RATE, year)) * (
        1 - parameters.displaced_commercial_risk
    )
    run = max(0.0, scenario.value(ShockVariable.DEPOSIT_RUN, year)) / PERCENT
    general = state.deposits * (parameters.deposit_outflow_per_point * lost_growth + run)
    participatory = (
        state.participatory_deposits * parameters.participatory_outflow_per_point * rate_gap
    )
    return general, participatory


def fire_sale_loss(liquid_assets: float, outflow: float, parameters: StressParameters) -> float:
    """F-ST-25 : ce que les actifs liquides ne paient pas se paie en vendant des titres en
    urgence, avec une décote ; la décote est la perte."""
    shortfall = max(0.0, outflow - liquid_assets)
    return shortfall * parameters.fire_sale_haircut


def inflation_costs(profile: BankProfile, scenario: Scenario, year: int) -> float:
    """F-ST-26 : les charges d'exploitation suivent l'inflation ; un point de plus les augmente
    d'un pour cent. Une inflation plus basse ne fait rien gagner (par prudence)."""
    extra = max(0.0, scenario.value(ShockVariable.INFLATION, year)) / PERCENT
    return profile.operating_expenses * extra


def _year(
    bank: Bank,
    scenario: Scenario,
    year: int,
    state: _State,
    sensitivity: CreditSensitivity,
    parameters: StressParameters,
) -> tuple[YearResult, _State]:
    profile = bank.profile
    npl_ratio = next_npl_ratio(state.npl_ratio, scenario, year, sensitivity)
    credit = credit_loss(profile, state.npl_ratio, npl_ratio, scenario, year)
    borne, absorbed = (
        shared_loss(credit, profile, parameters)
        if bank.bank_type is BankType.ISLAMIC
        else (credit, 0.0)
    )
    market = market_loss(profile, bank.bank_type, scenario, year, parameters)
    margin_change = _margin_change(profile, bank.bank_type, scenario, year, parameters)
    # Revenus nets : les commissions qui manquent, et les charges que l'inflation alourdit
    revenue = (profile.fees + profile.other_income) * _drop(
        scenario, ShockVariable.REVENUE, year
    ) + inflation_costs(profile, scenario, year)
    general, participatory = _outflows(state, scenario, year, parameters)
    outflow = general + participatory
    market += fire_sale_loss(state.liquid_assets, outflow, parameters)
    change = margin_change - revenue - borne - market
    net_income = profile.net_income + change
    equity = state.equity + change
    next_state = _State(
        npl_ratio=npl_ratio,
        equity=equity,
        liquid_assets=max(0.0, state.liquid_assets - outflow),
        deposits=state.deposits - outflow,
        participatory_deposits=state.participatory_deposits - participatory,
    )
    stressed = replace(
        profile,
        equity=equity,
        net_income=net_income,
        net_margin=profile.net_margin + margin_change,
        provisions=profile.provisions + borne,
        npl_amount=npl_ratio * profile.exposures,
        liquid_assets=next_state.liquid_assets,
        term_deposits=max(
            0.0, profile.term_deposits - (deposits_of(profile) - next_state.deposits)
        ),
    )
    losses = YearLosses(
        credit=borne,
        market=market,
        revenue=revenue,
        absorbed_by_depositors=absorbed,
        displaced_commercial_risk=max(0.0, -margin_change)
        if bank.bank_type is BankType.ISLAMIC
        else 0.0,
    )
    result = YearResult(year + 1, indicators_of(stressed), losses, equity, net_income)
    return result, next_state


def project(
    bank: Bank,
    scenario: Scenario,
    sensitivity: CreditSensitivity,
    parameters: StressParameters | None = None,
) -> Projection:
    """La trajectoire d'une banque sous un scénario, année par année."""
    chosen = parameters or StressParameters()
    profile = bank.profile
    start = indicators_of(profile)
    state = _State(
        npl_ratio=start[IndicatorCode.NPL_RATIO],
        equity=profile.equity,
        liquid_assets=profile.liquid_assets,
        deposits=deposits_of(profile),
        participatory_deposits=profile.participatory_deposits,
    )
    years: list[YearResult] = []
    for year in range(scenario.horizon):
        result, state = _year(bank, scenario, year, state, sensitivity, chosen)
        years.append(result)
    return Projection(bank, scenario, start, years)
