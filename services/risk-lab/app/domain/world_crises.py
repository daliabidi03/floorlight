"""Rejouer une crise réelle hors des États-Unis (EXT-163, ADR-095 D2) : les vrais chiffres annuels
du pays où elle a frappé le plus nettement (Banque mondiale, Eurostat, EIA).

Mêmes règles qu'ADR-037 D6, étendues aux nouvelles variables : la croissance se mesure par rapport
à la moyenne des trois années d'avant ; chômage, inflation et taux par rapport à l'année d'avant ;
marchés, change, pétrole et tourisme en variation cumulée depuis l'année d'avant. Une série absente
du pays n'est pas inventée : la variable reste sans choc, et la fiche de la crise le dit.
"""

from collections.abc import Callable, Mapping
from dataclasses import dataclass
from enum import StrEnum

from app.domain.stress_scenarios import MAX_HORIZON_YEARS, Scenario, ShockVariable

YEARS_BEFORE = 3
PERCENT = 100.0
DECIMALS = 2
DOLLAR_COUNTRY = "USA"


class RateSeries(StrEnum):
    """Le taux d'intérêt publié pour le pays de la crise ; aucun : pas de choc de taux."""

    LENDING = "LENDING"  # taux débiteur des banques (Banque mondiale)
    LONG_TERM = "LONG_TERM"  # rendement des emprunts d'État à 10 ans (Eurostat)
    NONE = "NONE"


@dataclass(frozen=True)
class CountryYear:
    """Une année d'un pays ; `None` : la série n'est pas publiée pour cette année."""

    gdp_growth: float | None
    unemployment: float | None
    inflation: float | None
    exchange_rate: float | None  # unités de monnaie locale pour un dollar
    equity_return: float | None  # variation annuelle de l'indice S&P Global du pays, en %
    lending_rate: float | None
    long_rate: float | None
    tourism_receipts: float | None  # dollars courants
    brent_usd: float | None


@dataclass(frozen=True)
class WorldEpisode:
    code: str
    name: str
    description: str
    country: str  # code ISO de la Banque mondiale
    first_year: int
    rate: RateSeries
    with_tourism: bool = False
    with_oil: bool = False
    # Choc de retraits mesuré dans les publications des autorités, en % des dépôts par année
    deposit_run: tuple[float, ...] = ()


def _rounded(values: list[float]) -> tuple[float, ...]:
    return tuple(round(value, DECIMALS) for value in values)


def _level_change(
    years: list[CountryYear], before: CountryYear, read: Callable[[CountryYear], float | None]
) -> tuple[float, ...] | None:
    """Un niveau (chômage, inflation, taux) par rapport à l'année d'avant la crise."""
    start = read(before)
    values = [read(year) for year in years]
    if start is None or any(value is None for value in values):
        return None
    return _rounded([value - start for value in values if value is not None])


def _cumulative_change(
    years: list[CountryYear], before: CountryYear, read: Callable[[CountryYear], float | None]
) -> tuple[float, ...] | None:
    """Une grandeur (change, pétrole, tourisme) en % depuis l'année d'avant la crise."""
    start = read(before)
    values = [read(year) for year in years]
    if start is None or start == 0 or any(value is None for value in values):
        return None
    return _rounded([(value / start - 1) * PERCENT for value in values if value is not None])


def _cumulative_returns(years: list[CountryYear]) -> tuple[float, ...] | None:
    """Les marchés : les variations annuelles publiées, composées."""
    returns = [year.equity_return for year in years]
    if any(value is None for value in returns):
        return None
    level = 1.0
    path: list[float] = []
    for value in returns:
        level *= 1 + (value or 0.0) / PERCENT
        path.append((level - 1) * PERCENT)
    return _rounded(path)


def _growth_gap(years: list[CountryYear], before: list[CountryYear]) -> tuple[float, ...] | None:
    usual = [year.gdp_growth for year in before]
    values = [year.gdp_growth for year in years]
    if any(value is None for value in [*usual, *values]):
        return None
    average = sum(value or 0.0 for value in usual) / len(usual)
    return _rounded([(value or 0.0) - average for value in values])


def world_scenario(episode: WorldEpisode, macro: Mapping[int, CountryYear]) -> Scenario:
    """Les chocs d'une crise, lus dans les séries publiées du pays (F-ST-27)."""
    start = episode.first_year
    before = [macro[start - back] for back in range(1, YEARS_BEFORE + 1)]
    years = [macro[start + offset] for offset in range(MAX_HORIZON_YEARS)]
    previous = before[0]
    paths: dict[ShockVariable, tuple[float, ...] | None] = {
        ShockVariable.GDP_GROWTH: _growth_gap(years, before),
        ShockVariable.UNEMPLOYMENT: _level_change(years, previous, lambda item: item.unemployment),
        ShockVariable.INFLATION: _level_change(years, previous, lambda item: item.inflation),
        ShockVariable.EQUITY_MARKET: _cumulative_returns(years),
    }
    # Le dollar face au dollar ne bouge pas : pas de choc de change pour les États-Unis
    if episode.country != DOLLAR_COUNTRY:
        paths[ShockVariable.EXCHANGE_RATE] = _cumulative_change(
            years, previous, lambda item: item.exchange_rate
        )
    if episode.rate is RateSeries.LENDING:
        paths[ShockVariable.POLICY_RATE] = _level_change(
            years, previous, lambda item: item.lending_rate
        )
    elif episode.rate is RateSeries.LONG_TERM:
        paths[ShockVariable.POLICY_RATE] = _level_change(
            years, previous, lambda item: item.long_rate
        )
    if episode.with_oil:
        paths[ShockVariable.OIL_PRICE] = _cumulative_change(
            years, previous, lambda item: item.brent_usd
        )
    if episode.with_tourism:
        paths[ShockVariable.TOURISM] = _cumulative_change(
            years, previous, lambda item: item.tourism_receipts
        )
    if episode.deposit_run:
        paths[ShockVariable.DEPOSIT_RUN] = episode.deposit_run
    return Scenario(
        code=episode.code,
        name=episode.name,
        description=episode.description,
        shocks={variable: path for variable, path in paths.items() if path is not None},
    )


# Les crises rejouées hors des États-Unis (ADR-095 D2) : le pays où chacune a frappé le plus
# nettement, et le taux qu'il publie. La Corée est écartée : ses marchés remontent de 41,7 % en
# 1999, au-delà des bornes d'un curseur ; la Thaïlande, d'où la crise est partie, est gardée.
WORLD_EPISODES = (
    WorldEpisode(
        "ASIA_1997",
        "Crise asiatique de 1997",
        "Les années 1997 à 1999 en Thaïlande, d'où la crise est partie.",
        "THA",
        1997,
        RateSeries.LENDING,
    ),
    WorldEpisode(
        "DOTCOM_2001",
        "Bulle internet",
        "Les années 2001 à 2003 aux États-Unis.",
        "USA",
        2001,
        RateSeries.LENDING,
    ),
    WorldEpisode(
        "EURO_DEBT_2010",
        "Dettes souveraines européennes",
        "Les années 2010 à 2012 en Grèce ; le taux est celui des emprunts d'État à 10 ans.",
        "GRC",
        2010,
        RateSeries.LONG_TERM,
    ),
    WorldEpisode(
        "TUNISIA_2011",
        "Révolution tunisienne",
        "Les années 2011 à 2013 en Tunisie.",
        "TUN",
        2011,
        RateSeries.NONE,
        with_tourism=True,
    ),
    WorldEpisode(
        "OIL_2015",
        "Chute du pétrole",
        "Les années 2015 à 2017 au Nigeria, grand exportateur de pétrole.",
        "NGA",
        2015,
        RateSeries.LENDING,
        with_oil=True,
    ),
    WorldEpisode(
        "TOURISM_2015",
        "Choc du tourisme de 2015",
        "Les années 2015 à 2017 en Tunisie, après les attentats du Bardo et de Sousse.",
        "TUN",
        2015,
        RateSeries.NONE,
        with_tourism=True,
    ),
    WorldEpisode(
        "COVID_2020_TUN",
        "COVID-19 en Tunisie",
        "Les années 2020 à 2022 en Tunisie.",
        "TUN",
        2020,
        RateSeries.NONE,
    ),
    # Ajoutées le 20/11/2026 (EXT-187, ADR-097 D4), sur les séries publiées du pays touché.
    # Écartées parce qu'un de leurs chocs sort des bornes d'un curseur, comme la Corée : la Russie
    # de 1998 (change +386 %, inflation +71 points, marchés en baisse de 84 %), la crise
    # obligataire de 1994 (actions américaines +59 % en cumulé) et la crise des gilts de 2022
    # (croissance mesurée face à 2020)
    WorldEpisode(
        "TAPER_2013",
        "Taper tantrum",
        "Les années 2013 à 2015 en Indonésie, après le signal de la Réserve fédérale.",
        "IDN",
        2013,
        RateSeries.LENDING,
    ),
    WorldEpisode(
        "CHF_2015",
        "Choc du franc suisse",
        "Les années 2015 à 2017 en Suisse, après la fin du cours plancher.",
        "CHE",
        2015,
        RateSeries.LENDING,
    ),
    WorldEpisode(
        "BREXIT_2016",
        "Brexit",
        "Les années 2016 à 2018 au Royaume-Uni ; le taux est celui des emprunts d'État à 10 ans.",
        "GBR",
        2016,
        RateSeries.LONG_TERM,
    ),
)
