"""Rejouer une crise réelle (ST-SCN-02, ADR-037 D6) : les vrais chiffres américains.

Chaque écart se mesure par rapport à l'avant-crise : la croissance moyenne des trois années d'avant,
le niveau de chômage et de taux de l'année d'avant. Les marchés cumulent les variations publiées.
"""

from collections.abc import Mapping
from dataclasses import dataclass

from app.domain.stress_scenarios import MAX_HORIZON_YEARS, Scenario, ShockVariable

YEARS_BEFORE = 3


@dataclass(frozen=True)
class MacroYear:
    gdp_growth: float
    unemployment: float
    short_rate: float
    equity_return: float


@dataclass(frozen=True)
class Episode:
    code: str
    name: str
    description: str
    first_year: int
    # Choc de retraits mesuré dans les publications des autorités, en % des dépôts par année
    deposit_run: tuple[float, ...] = ()


EPISODES = (
    Episode("CRISIS_2008", "Crise de 2008", "Les années 2008 à 2010 aux États-Unis.", 2008),
    Episode("COVID_2020", "COVID-19", "Les années 2020 à 2022 aux États-Unis.", 2020),
    Episode(
        "RATES_2022", "Hausse des taux de 2022", "Les années 2022 à 2024 aux États-Unis.", 2022
    ),
    # Retraits du 9 mars 2023 chez Silicon Valley Bank : plus de 40 milliards de dollars
    # (Réserve fédérale, revue d'avril 2023, p. 18), pour environ 175,4 milliards de dépôts fin
    # 2022 (FDIC, communiqué PR-16-2023) : 22,8 % des dépôts en un jour (ADR-095 D2)
    Episode(
        "BANKS_2023",
        "Faillites bancaires de 2023",
        "Les années 2023 à 2025 aux États-Unis, et la ruée sur Silicon Valley Bank.",
        2023,
        deposit_run=(22.8,),
    ),
)


def historical_scenario(episode: Episode, macro: Mapping[int, MacroYear]) -> Scenario:
    start = episode.first_year
    before = [macro[start - back] for back in range(1, YEARS_BEFORE + 1)]
    usual_growth = sum(item.gdp_growth for item in before) / YEARS_BEFORE
    years = [macro[start + offset] for offset in range(MAX_HORIZON_YEARS)]
    equity: list[float] = []
    level = 1.0
    for item in years:
        level *= 1 + item.equity_return / 100
        equity.append(round((level - 1) * 100, 1))
    run = {ShockVariable.DEPOSIT_RUN: episode.deposit_run} if episode.deposit_run else {}
    return Scenario(
        code=episode.code,
        name=episode.name,
        description=episode.description,
        shocks=run
        | {
            ShockVariable.GDP_GROWTH: tuple(
                round(item.gdp_growth - usual_growth, 2) for item in years
            ),
            ShockVariable.UNEMPLOYMENT: tuple(
                round(item.unemployment - before[0].unemployment, 2) for item in years
            ),
            ShockVariable.POLICY_RATE: tuple(
                round(item.short_rate - before[0].short_rate, 2) for item in years
            ),
            ShockVariable.EQUITY_MARKET: tuple(equity),
        },
    )
