"""Les relations entre variables, estimées sur les séries publiées (EXT-166, ADR-095 D3).

Moindres carrés ordinaires sur des chiffres annuels, une relation par ligne : coefficient, t de
Student, R², nombre d'années. Rien n'est réglé à la main : une relation qui n'est pas
significative, ou dont le signe contredit l'économie, est montrée et n'est pas retenue.
"""

import csv
from collections.abc import Callable
from functools import lru_cache
from pathlib import Path

import numpy as np
import numpy.typing as npt

from app.domain.stress_scenarios import ShockVariable
from app.domain.variable_links import Link, LinkForm

DATA = Path(__file__).resolve().parents[1] / "data"
WORLD_BANK = "Banque mondiale, World Development Indicators"
H15 = "Réserve fédérale, H.15 (taux à 3 mois) ; Banque mondiale (inflation)"
EIA_AND_WORLD_BANK = "EIA (Brent) ; Banque mondiale (inflation, croissance)"
PERCENT = 100.0
FIRST_YEAR = 1991
LAST_YEAR = 2025

FloatArray = npt.NDArray[np.float64]
Series = dict[int, dict[str, float | None]]


def _read(name: str, key: str = "country", wanted: str | None = None) -> Series:
    rows: Series = {}
    with (DATA / name).open() as source:
        for row in csv.DictReader(source):
            if wanted is None or row.get(key) == wanted:
                rows[int(row["year"])] = {
                    column: (float(value) if value else None)
                    for column, value in row.items()
                    if column not in (key, "year")
                }
    return rows


def _change(series: Series, column: str, year: int) -> float | None:
    """La variation d'une année sur l'autre, en %."""
    before = series.get(year - 1, {}).get(column)
    now = series.get(year, {}).get(column)
    return None if before in (None, 0.0) or now is None else (now / before - 1) * PERCENT


def ols(response: FloatArray, regressors: list[FloatArray]) -> tuple[FloatArray, FloatArray, float]:
    """Coefficients (constante en premier), t de Student, R²."""
    design = np.column_stack([np.ones(len(response)), *regressors])
    coefficients = np.linalg.lstsq(design, response, rcond=None)[0]
    residuals = response - design @ coefficients
    squared = float(residuals @ residuals)
    total = float(((response - response.mean()) ** 2).sum())
    variance = squared / (len(response) - design.shape[1])
    errors = np.sqrt(np.diag(variance * np.linalg.inv(design.T @ design)))
    return coefficients, coefficients / errors, 1 - squared / total


def _sample(
    rows: Callable[[int], tuple[float | None, ...]],
) -> tuple[list[int], list[tuple[float, ...]]]:
    years: list[int] = []
    values: list[tuple[float, ...]] = []
    for year in range(FIRST_YEAR, LAST_YEAR + 1):
        row = rows(year)
        if all(value is not None for value in row):
            years.append(year)
            values.append(tuple(value for value in row if value is not None))
    return years, values


def _fit(
    rows: Callable[[int], tuple[float | None, ...]],
) -> tuple[list[int], FloatArray, FloatArray, float]:
    years, values = _sample(rows)
    table = np.asarray(values, dtype=np.float64)
    coefficients, t_values, r_squared = ols(
        table[:, 0], [table[:, column] for column in range(1, table.shape[1])]
    )
    return years, coefficients, t_values, r_squared


@lru_cache(maxsize=1)
def estimated_links() -> tuple[Link, ...]:
    """Les relations, dans l'ordre du graphe ; chacune dit si elle est retenue et pourquoi."""
    tunisia = _read("macro-world.csv", wanted="TUN")
    usa_world = _read("macro-world.csv", wanted="USA")
    usa_rates = _read("macro-usa.csv", key="__none__")

    def growth(year: int) -> tuple[float | None, ...]:
        return (
            tunisia.get(year, {}).get("gdp_growth"),
            _change(tunisia, "tourism_receipts", year),
            _change(tunisia, "exchange_rate", year - 1),
        )

    years, coefficients, t_values, r_squared = _fit(growth)
    tourism = Link(
        ShockVariable.TOURISM,
        ShockVariable.GDP_GROWTH,
        LinkForm.CHANGE_TO_FLOW,
        0,
        float(coefficients[1]),
        float(t_values[1]),
        r_squared,
        len(years),
        years[0],
        years[-1],
        "Tunisie",
        WORLD_BANK,
        +1,
        "Des recettes du tourisme qui baissent font baisser la croissance de l'année.",
    )
    exchange = Link(
        ShockVariable.EXCHANGE_RATE,
        ShockVariable.GDP_GROWTH,
        LinkForm.CHANGE_TO_FLOW,
        1,
        float(coefficients[2]),
        float(t_values[2]),
        r_squared,
        len(years),
        years[0],
        years[-1],
        "Tunisie",
        WORLD_BANK,
        -1,
        "Les dépréciations du dinar ont précédé d'un an les ralentissements : un lien "
        "statistique, pas une cause démontrée.",
    )

    def okun(year: int) -> tuple[float | None, ...]:
        before = tunisia.get(year - 1, {}).get("unemployment")
        now = tunisia.get(year, {}).get("unemployment")
        change = None if before is None or now is None else now - before
        return (change, tunisia.get(year, {}).get("gdp_growth"))

    years_okun, okun_coefficients, okun_t, okun_r2 = _fit(okun)
    okun_link = Link(
        ShockVariable.GDP_GROWTH,
        ShockVariable.UNEMPLOYMENT,
        LinkForm.FLOW_TO_LEVEL_CHANGE,
        0,
        float(okun_coefficients[1]),
        float(okun_t[1]),
        okun_r2,
        len(years_okun),
        years_okun[0],
        years_okun[-1],
        "Tunisie",
        WORLD_BANK,
        -1,
        "Loi d'Okun : un point de croissance en moins fait monter le chômage.",
    )

    def rate(year: int) -> tuple[float | None, ...]:
        return (
            usa_rates.get(year, {}).get("short_rate"),
            usa_world.get(year, {}).get("inflation"),
        )

    years_rate, rate_coefficients, rate_t, rate_r2 = _fit(rate)
    rate_link = Link(
        ShockVariable.INFLATION,
        ShockVariable.POLICY_RATE,
        LinkForm.LEVEL_TO_LEVEL,
        0,
        float(rate_coefficients[1]),
        float(rate_t[1]),
        rate_r2,
        len(years_rate),
        years_rate[0],
        years_rate[-1],
        "États-Unis",
        H15,
        +1,
        "La banque centrale monte son taux quand l'inflation monte. Estimé aux États-Unis : "
        "nos sources ne publient pas le taux directeur tunisien.",
    )

    def pass_through(year: int) -> tuple[float | None, ...]:
        return (tunisia.get(year, {}).get("inflation"), _change(tunisia, "exchange_rate", year))

    years_fx, fx_coefficients, fx_t, fx_r2 = _fit(pass_through)
    fx_inflation = Link(
        ShockVariable.EXCHANGE_RATE,
        ShockVariable.INFLATION,
        LinkForm.CHANGE_TO_FLOW,
        0,
        float(fx_coefficients[1]),
        float(fx_t[1]),
        fx_r2,
        len(years_fx),
        years_fx[0],
        years_fx[-1],
        "Tunisie",
        WORLD_BANK,
        +1,
        "Sur les chiffres annuels publics, l'inflation tunisienne ne suit pas le change de "
        "l'année : relation non retenue.",
    )

    def oil_inflation(year: int) -> tuple[float | None, ...]:
        before = tunisia.get(year - 1, {}).get("inflation")
        now = tunisia.get(year, {}).get("inflation")
        change = None if before is None or now is None else now - before
        return (change, _change(tunisia, "brent_usd", year))

    years_oil, oil_coefficients, oil_t, oil_r2 = _fit(oil_inflation)
    oil_link = Link(
        ShockVariable.OIL_PRICE,
        ShockVariable.INFLATION,
        LinkForm.CHANGE_TO_FLOW,
        0,
        float(oil_coefficients[1]),
        float(oil_t[1]),
        oil_r2,
        len(years_oil),
        years_oil[0],
        years_oil[-1],
        "Tunisie",
        EIA_AND_WORLD_BANK,
        +1,
        "Le prix du pétrole et l'inflation tunisienne ne bougent pas ensemble de façon "
        "significative : relation non retenue.",
    )

    def oil_growth(year: int) -> tuple[float | None, ...]:
        return (tunisia.get(year, {}).get("gdp_growth"), _change(tunisia, "brent_usd", year))

    years_og, og_coefficients, og_t, og_r2 = _fit(oil_growth)
    oil_growth_link = Link(
        ShockVariable.OIL_PRICE,
        ShockVariable.GDP_GROWTH,
        LinkForm.CHANGE_TO_FLOW,
        0,
        float(og_coefficients[1]),
        float(og_t[1]),
        og_r2,
        len(years_og),
        years_og[0],
        years_og[-1],
        "Tunisie",
        EIA_AND_WORLD_BANK,
        -1,
        "Dans les chiffres, croissance et pétrole montent ensemble, portés par l'économie "
        "mondiale : un baril plus cher y semblerait bon pour un pays importateur. Relation de "
        "signe contraire à l'économie : non retenue.",
    )
    return (tourism, exchange, okun_link, rate_link, fx_inflation, oil_link, oil_growth_link)
