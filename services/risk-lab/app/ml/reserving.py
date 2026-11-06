"""Les triangles, l'erreur de Mack et l'approche par apprentissage (ACT-04, ADR-038 D7)."""

from dataclasses import dataclass
from enum import StrEnum

import chainladder as cl
import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingRegressor

from app.domain.reserving import FloatArray, synthetic_triangle, without_last_diagonal

SYNTHETIC_SEED = 20261106
SYNTHETIC_FIRST_YEAR = 2015


class TriangleCode(StrEnum):
    RAA = "RAA"
    GENINS = "GENINS"
    UKMOTOR = "UKMOTOR"
    SYNTHETIC = "SYNTHETIC"


@dataclass(frozen=True)
class TriangleInfo:
    name: str
    description: str
    source: str
    is_synthetic: bool


TRIANGLES = {
    TriangleCode.RAA: TriangleInfo(
        "Responsabilité civile américaine",
        "Sinistres cumulés déclarés, 1981 à 1990.",
        "Reinsurance Association of America, 1991, repris par T. Mack, 1993 ; paquet chainladder.",
        is_synthetic=False,
    ),
    TriangleCode.GENINS: TriangleInfo(
        "Assurance générale",
        "Sinistres cumulés, 10 années.",
        "G. Taylor et F. Ashe, 1983, repris par T. Mack, 1993 ; paquet chainladder.",
        is_synthetic=False,
    ),
    TriangleCode.UKMOTOR: TriangleInfo(
        "Automobile britannique",
        "Sinistres cumulés, 7 années.",
        "S. Christofides, 1997, Claims Reserving Manual ; paquet chainladder.",
        is_synthetic=False,
    ),
    TriangleCode.SYNTHETIC: TriangleInfo(
        "Triangle synthétique",
        "Un portefeuille inventé qui grandit de 4 % par an, avec un bruit fixé par une graine.",
        "Généré par Floorlight : aucune donnée réelle.",
        is_synthetic=True,
    ),
}
SAMPLE_NAMES = {
    TriangleCode.RAA: "raa",
    TriangleCode.GENINS: "genins",
    TriangleCode.UKMOTOR: "ukmotor",
}


@dataclass(frozen=True)
class Triangle:
    code: TriangleCode
    origins: list[str]
    ages: list[int]
    values: FloatArray


def load_triangle(code: TriangleCode) -> Triangle:
    if code is TriangleCode.SYNTHETIC:
        values = synthetic_triangle(SYNTHETIC_SEED)
        years = len(values)
        origins = [str(SYNTHETIC_FIRST_YEAR + year) for year in range(years)]
        return Triangle(code, origins, [12 * (age + 1) for age in range(years)], values)
    sample = cl.load_sample(SAMPLE_NAMES[code])
    frame = sample.to_frame()
    origins = [str(period.year) for period in frame.index]
    ages = [int(age) for age in frame.columns]
    return Triangle(code, origins, ages, frame.to_numpy(dtype=float))


def _chainladder_triangle(triangle: Triangle) -> cl.Triangle:
    rows = [
        {
            "origin": origin,
            "valuation": str(int(origin) + index),
            "value": float(value),
        }
        for origin, line in zip(triangle.origins, triangle.values, strict=True)
        for index, value in enumerate(line)
        if not np.isnan(value)
    ]
    return cl.Triangle(
        pd.DataFrame(rows),
        origin="origin",
        development="valuation",
        columns=["value"],
        cumulative=True,
    )


def mack_errors(triangle: Triangle) -> tuple[list[float], float]:
    """L'erreur de Mack par année de survenance, et sur toute la provision (F-ACT-11)."""
    fitted = cl.MackChainladder().fit(_chainladder_triangle(triangle))
    by_origin = fitted.summary_.to_frame()["Mack Std Err"].fillna(0.0).tolist()
    total = float(fitted.total_mack_std_err_.to_numpy().ravel()[0])
    return [float(value) for value in by_origin], total


def _training_rows(triangle: FloatArray) -> pd.DataFrame:
    """Une ligne par rapport observé : âge, montant déjà connu, ce qui s'y est ajouté."""
    rows = []
    for line in triangle:
        known = line[~np.isnan(line)]
        for age in range(len(known) - 1):
            rows.append(
                {
                    "age": age,
                    "log_amount": np.log(max(known[age], 1.0)),
                    "ratio": max(known[age + 1] / max(known[age], 1.0), 1e-3),
                }
            )
    return pd.DataFrame(rows)


def _fit_ratios(triangle: FloatArray, seed: int) -> HistGradientBoostingRegressor:
    rows = _training_rows(triangle)
    model = HistGradientBoostingRegressor(
        max_iter=60, learning_rate=0.1, max_depth=2, min_samples_leaf=3, random_state=seed
    )
    model.fit(rows[["age", "log_amount"]], rows["ratio"])
    return model


def boosted_reserves(triangle: FloatArray, seed: int) -> list[float]:
    """L'approche par apprentissage (optionnelle dans ACT-04) : le rapport appris sur le montant."""
    model = _fit_ratios(triangle, seed)
    columns = triangle.shape[1]
    reserves = []
    for line in triangle:
        known = line[~np.isnan(line)]
        amount = float(known[-1])
        projected = amount
        for age in range(len(known) - 1, columns - 1):
            row = pd.DataFrame({"age": [age], "log_amount": [np.log(max(projected, 1.0))]})
            projected *= max(float(model.predict(row)[0]), 1.0)
        reserves.append(projected - amount)
    return reserves


def next_diagonal_of_boosting(triangle: FloatArray, seed: int) -> float:
    """Ce que l'apprentissage aurait prévu pour la dernière diagonale, sans l'avoir vue."""
    earlier = without_last_diagonal(triangle)
    model = _fit_ratios(earlier[:-1, :-1], seed)
    total = 0.0
    for line in earlier[:-1]:
        known = line[~np.isnan(line)]
        age = len(known) - 1
        if age < triangle.shape[1] - 2:
            row = pd.DataFrame({"age": [age], "log_amount": [np.log(max(known[-1], 1.0))]})
            total += float(known[-1]) * (max(float(model.predict(row)[0]), 1.0) - 1)
    return total
