"""Expliquer un stress test (XAI-ST-01 à 06, ADR-037 D9, F-ST-16 à 18).

La chaîne de calcul est déterministe et les facteurs sont peu nombreux : la valeur de Shapley se
calcule exactement, sans échantillonnage. La somme des parts redonne donc l'écart à expliquer.
"""

import math
from collections.abc import Callable, Hashable, Sequence
from dataclasses import dataclass, fields, replace
from enum import StrEnum
from itertools import combinations

from app.domain.bank_panel import Bank, BankProfile, IndicatorCode, indicator_label
from app.domain.stress_chain import CreditSensitivity, Projection, project
from app.domain.stress_scenarios import SHOCK_LABELS, Scenario, ShockVariable

PERCENT = 100.0
NARROW_NO_BREAK_SPACE = chr(0x202F)
# En dessous d'un centième de point, l'écart n'a pas de sens : la chaîne arrondit au-delà
NEGLIGIBLE_POINTS = 0.005
NEGLIGIBLE_LOSS = 0.5
TOTAL_ASSETS_FIELD = "total_assets"


class ProfileFactor(StrEnum):
    CAPITAL = "CAPITAL"
    ASSET_QUALITY = "ASSET_QUALITY"
    MARKET_BOOK = "MARKET_BOOK"
    EARNINGS = "EARNINGS"
    FUNDING = "FUNDING"
    BUSINESS_MODEL = "BUSINESS_MODEL"


class LossChannel(StrEnum):
    CREDIT = "CREDIT"
    MARKET = "MARKET"
    MARGIN = "MARGIN"
    REVENUE = "REVENUE"


FACTOR_LABELS = {
    ProfileFactor.CAPITAL: "Fonds propres et actifs pondérés",
    ProfileFactor.ASSET_QUALITY: "Volume et qualité des financements",
    ProfileFactor.MARKET_BOOK: "Titres et biens loués",
    ProfileFactor.EARNINGS: "Revenus et charges",
    ProfileFactor.FUNDING: "Dépôts et liquidités",
    ProfileFactor.BUSINESS_MODEL: "Modèle de banque (pertes partagées, gap de taux)",
}
# Chaque champ du bilan appartient à un seul facteur ; `total_assets` sert d'échelle commune
FACTOR_FIELDS = {
    ProfileFactor.CAPITAL: ("equity", "risk_weighted_assets"),
    ProfileFactor.ASSET_QUALITY: ("financing", "exposures", "npl_amount", "npl_reserves"),
    ProfileFactor.MARKET_BOOK: ("securities", "ijara", "equity_like_financing"),
    ProfileFactor.EARNINGS: (
        "net_margin",
        "fees",
        "other_income",
        "operating_expenses",
        "provisions",
        "net_income",
    ),
    ProfileFactor.FUNDING: (
        "liquid_assets",
        "demand_deposits",
        "term_deposits",
        "participatory_deposits",
    ),
}
CHANNEL_LABELS = {
    LossChannel.CREDIT: "Crédit",
    LossChannel.MARKET: "Marché",
    LossChannel.MARGIN: "Marge",
    LossChannel.REVENUE: "Autres revenus",
}


@dataclass(frozen=True)
class Contribution:
    """Une part de l'écart, en points de solvabilité ; négative quand elle fait baisser le ratio."""

    code: str
    label: str
    points: float
    # La part de la baisse qu'explique ce choc, en % (EXT-170) ; rien s'il ne fait pas baisser
    share_of_fall: float | None = None


@dataclass(frozen=True)
class ChannelLoss:
    code: LossChannel
    label: str
    amount: float
    share: float
    # L'indicateur qui porte cette perte, pour cette banque
    indicator: str


@dataclass(frozen=True)
class BankExplanation:
    bank_code: str
    bank_name: str
    solvency_points: float
    contributions: list[Contribution]
    drivers_answer: str
    channels: list[ChannelLoss]
    channels_answer: str


@dataclass(frozen=True)
class PanelBank:
    """Une banque du panel, jouée dans ce scénario même si le test ne la comptait pas."""

    code: str
    name: str
    solvency_points: float


@dataclass(frozen=True)
class BankGap:
    first_name: str
    second_name: str
    first_points: float
    second_points: float
    contributions: list[Contribution]
    answer: str


def shapley_values[Player: Hashable](
    players: Sequence[Player], value_of: Callable[[frozenset[Player]], float]
) -> dict[Player, float]:
    """F-ST-16 : l'apport moyen de chaque joueur, sur tous les ordres d'arrivée possibles."""
    known: dict[frozenset[Player], float] = {}

    def value(coalition: frozenset[Player]) -> float:
        if coalition not in known:
            known[coalition] = value_of(coalition)
        return known[coalition]

    count = len(players)
    shares: dict[Player, float] = {}
    for player in players:
        others = [other for other in players if other != player]
        total = 0.0
        for size in range(count):
            arrangements = math.factorial(size) * math.factorial(count - size - 1)
            weight = arrangements / math.factorial(count)
            for members in combinations(others, size):
                coalition = frozenset(members)
                total += weight * (value(coalition | {player}) - value(coalition))
        shares[player] = total
    return shares


def solvency_change(projection: Projection) -> float:
    """L'écart, en points, entre la solvabilité de 2024 et son point le plus bas."""
    code = IndicatorCode.SOLVENCY_RATIO
    lowest = min(year.indicators[code] for year in projection.years)
    return (lowest - projection.start[code]) * PERCENT


def _restricted(scenario: Scenario, kept: frozenset[ShockVariable]) -> Scenario:
    return replace(
        scenario,
        shocks={variable: path for variable, path in scenario.shocks.items() if variable in kept},
    )


def _number(value: float, digits: int = 1) -> str:
    return f"{value:.{digits}f}".replace(".", ",")


def _points(value: float) -> str:
    """« 1,5 point », « 3,0 points » : le pluriel à partir de deux."""
    return f"{_number(value)} point{'s' if round(value, 1) >= 2 else ''}"


def _amount(value: float) -> str:
    return f"{value:,.0f}".replace(",", NARROW_NO_BREAK_SPACE)


def _rate(value: float) -> str:
    return f"{_number(value * PERCENT)}{NARROW_NO_BREAK_SPACE}%"


def _sorted(contributions: list[Contribution]) -> list[Contribution]:
    return sorted(contributions, key=lambda item: item.points)


def shock_contributions(
    bank: Bank, scenario: Scenario, sensitivity: CreditSensitivity
) -> list[Contribution]:
    """XAI-ST-02 : la part de chaque choc dans la baisse de la solvabilité (F-ST-16)."""
    shares = shapley_values(
        list(scenario.shocks),
        lambda kept: solvency_change(project(bank, _restricted(scenario, kept), sensitivity)),
    )
    return _sorted(
        [
            Contribution(variable.value, SHOCK_LABELS[variable], points)
            for variable, points in shares.items()
        ]
    )


def with_shares(contributions: list[Contribution]) -> list[Contribution]:
    """F-ST-29 : la part de la baisse qu'explique chaque choc qui fait baisser le ratio.

    Les parts se rapportent à la somme des effets à la baisse : elles font 100 % ensemble, même
    quand un autre choc fait remonter un peu le ratio.
    """
    fall = sum(item.points for item in contributions if item.points < 0)
    if fall > -NEGLIGIBLE_POINTS:
        return contributions
    return [
        replace(item, share_of_fall=round(PERCENT * item.points / fall, 1))
        if item.points < 0
        else item
        for item in contributions
    ]


def drivers_answer(total: float, contributions: list[Contribution]) -> str:
    worst = contributions[0] if contributions else None
    if (
        worst is None
        or total > -NEGLIGIBLE_POINTS
        or worst.points > -NEGLIGIBLE_POINTS
        or worst.share_of_fall is None
    ):
        return "Ce scénario ne fait pas baisser la solvabilité de cette banque."
    share = f"{_number(worst.share_of_fall, 0)}{NARROW_NO_BREAK_SPACE}%"
    return (
        f"Le choc « {worst.label.lower()} » explique {share} "
        f"de la baisse de solvabilité : {_points(-worst.points)} sur les "
        f"{_number(-total)} perdus."
    )


def scaled_to(bank: Bank, total_assets: float) -> Bank:
    """La même banque à une autre taille : ses ratios ne changent pas (F-ST-17)."""
    factor = total_assets / bank.profile.total_assets
    amounts = {
        field.name: getattr(bank.profile, field.name) * factor for field in fields(BankProfile)
    }
    return replace(bank, profile=BankProfile(**amounts))


def _hybrid(first: Bank, second: Bank, taken: frozenset[ProfileFactor]) -> Bank:
    """La première banque, avec les facteurs choisis repris de la seconde, à même taille."""
    moved = {
        name: getattr(second.profile, name)
        for factor in taken
        for name in FACTOR_FIELDS.get(factor, ())
    }
    bank_type = second.bank_type if ProfileFactor.BUSINESS_MODEL in taken else first.bank_type
    return replace(first, bank_type=bank_type, profile=replace(first.profile, **moved))


def gap_contributions(
    first: Bank, second: Bank, scenario: Scenario, sensitivity: CreditSensitivity
) -> list[Contribution]:
    """XAI-ST-03, 05, 06 : ce qui sépare les deux banques, facteur par facteur (F-ST-17)."""
    resized = scaled_to(second, first.profile.total_assets)
    has_two_types = first.bank_type is not second.bank_type
    factors = [
        factor
        for factor in ProfileFactor
        if has_two_types or factor is not ProfileFactor.BUSINESS_MODEL
    ]
    shares = shapley_values(
        factors,
        lambda taken: solvency_change(
            project(_hybrid(first, resized, taken), scenario, sensitivity)
        ),
    )
    return _sorted(
        [
            Contribution(factor.value, FACTOR_LABELS[factor], points)
            for factor, points in shares.items()
        ]
    )


def gap_answer(
    first_name: str, second_name: str, gap: float, contributions: list[Contribution]
) -> str:
    """Qui perd le plus, de combien, et le facteur qui pèse le plus dans ce sens."""
    if abs(gap) < NEGLIGIBLE_POINTS:
        return "Les deux banques perdent autant de solvabilité sous ce scénario."
    weaker = second_name if gap < 0 else first_name
    # Un écart négatif vient des parts négatives ; un écart positif, des parts positives
    main = contributions[0] if gap < 0 else contributions[-1]
    return (
        f"Écart de {_number(abs(gap))} points en défaveur de {weaker}, "
        f"d'abord par : {main.label.lower()}."
    )


def _channel_amounts(projection: Projection) -> dict[LossChannel, float]:
    """F-ST-18 : les quatre canaux redonnent la baisse des fonds propres de toute la période."""
    credit = sum(year.losses.credit for year in projection.years)
    market = sum(year.losses.market for year in projection.years)
    revenue = sum(year.losses.revenue for year in projection.years)
    equity_loss = projection.bank.profile.equity - projection.years[-1].equity
    return {
        LossChannel.CREDIT: credit,
        LossChannel.MARKET: market,
        LossChannel.MARGIN: equity_loss - credit - market - revenue,
        LossChannel.REVENUE: revenue,
    }


def _path_text(projection: Projection, code: IndicatorCode) -> str:
    label = indicator_label(code, projection.bank.bank_type)
    last = projection.years[-1].indicators[code]
    return f"{label} : de {_rate(projection.start[code])} à {_rate(last)}"


def _channel_indicator(projection: Projection, channel: LossChannel) -> str:
    """XAI-ST-04 : l'indicateur de la banque qui porte ce canal."""
    profile = projection.bank.profile
    if channel is LossChannel.CREDIT:
        return _path_text(projection, IndicatorCode.NPL_RATIO)
    if channel is LossChannel.MARGIN:
        return _path_text(projection, IndicatorCode.NET_MARGIN)
    if channel is LossChannel.MARKET:
        return f"Titres : {_rate(profile.securities / profile.total_assets)} du bilan"
    return f"Commissions et autres revenus : {_amount(profile.fees + profile.other_income)} MDT"


def loss_channels(projection: Projection) -> list[ChannelLoss]:
    amounts = _channel_amounts(projection)
    total = sum(max(0.0, amount) for amount in amounts.values())
    return sorted(
        (
            ChannelLoss(
                channel,
                CHANNEL_LABELS[channel],
                amount,
                max(0.0, amount) / total if total > 0 else 0.0,
                _channel_indicator(projection, channel),
            )
            for channel, amount in amounts.items()
        ),
        key=lambda item: item.amount,
        reverse=True,
    )


def channels_answer(channels: list[ChannelLoss]) -> str:
    top = channels[0] if channels else None
    if top is None or top.amount < NEGLIGIBLE_LOSS:
        return "Ce scénario ne cause aucune perte à cette banque."
    indicator = top.indicator[0].lower() + top.indicator[1:]
    return (
        f"Le canal {top.label.lower()} pèse le plus : {_amount(top.amount)} MDT, "
        f"soit {_rate(top.share)} des pertes ({indicator})."
    )


def explain_bank(bank: Bank, scenario: Scenario, sensitivity: CreditSensitivity) -> BankExplanation:
    projection = project(bank, scenario, sensitivity)
    total = solvency_change(projection)
    contributions = with_shares(shock_contributions(bank, scenario, sensitivity))
    channels = loss_channels(projection)
    return BankExplanation(
        bank_code=bank.code,
        bank_name=bank.name,
        solvency_points=total,
        contributions=contributions,
        drivers_answer=drivers_answer(total, contributions),
        channels=channels,
        channels_answer=channels_answer(channels),
    )


def explain_gap(
    first: Bank, second: Bank, scenario: Scenario, sensitivity: CreditSensitivity
) -> BankGap:
    first_points = solvency_change(project(first, scenario, sensitivity))
    second_points = solvency_change(project(second, scenario, sensitivity))
    contributions = gap_contributions(first, second, scenario, sensitivity)
    return BankGap(
        first_name=first.name,
        second_name=second.name,
        first_points=first_points,
        second_points=second_points,
        contributions=contributions,
        answer=gap_answer(first.name, second.name, second_points - first_points, contributions),
    )
