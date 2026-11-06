"""Le modèle satellite de référence (ST-MDL-01, ADR-037 D2, F-ST-03).

Une régression linéaire, sur 24 ans de banques américaines, de la variation relative du ratio de
prêts non performants : la chaîne de calcul applique ces sensibilités aux banques tunisiennes,
faute d'historique assez long sur elles. Les coefficients sont contraints au bon signe : les taux
baissent pendant les crises, et sans contrainte, une hausse de taux réduirait les impayés.
"""

from functools import lru_cache
from pathlib import Path

import numpy as np
import numpy.typing as npt
import pandas as pd

from app.domain.historical_scenarios import MacroYear
from app.domain.scenario_plausibility import MacroHistory
from app.domain.stress_chain import CreditSensitivity

DATA_FOLDER = Path(__file__).resolve().parents[1] / "data"
PANEL_FILE = DATA_FOLDER / "fdic-panel.csv.gz"
MACRO_FILE = DATA_FOLDER / "macro-usa.csv"
FloatArray = npt.NDArray[np.float64]


def read_panel() -> pd.DataFrame:
    return pd.read_csv(PANEL_FILE)


def read_macro() -> pd.DataFrame:
    return pd.read_csv(MACRO_FILE).set_index("year")


def yearly_changes(panel: pd.DataFrame, macro: pd.DataFrame) -> pd.DataFrame:
    """Par année : la variation relative du ratio moyen, et les écarts macroéconomiques."""
    average = panel.groupby("year")["npl_percent"].mean()
    table = pd.DataFrame(
        {
            "npl_change": np.log(average / average.shift(1)),
            "gdp_gap": macro["gdp_growth"] - macro["gdp_growth"].mean(),
            "unemployment_change": macro["unemployment"].diff(),
            "rate_change": macro["short_rate"].diff(),
        }
    )
    return table.dropna()


def _least_squares(table: pd.DataFrame, columns: list[str]) -> dict[str, float]:
    variables = np.column_stack(
        [np.ones(len(table)), *(table[column].to_numpy() for column in columns)]
    )
    coefficients = np.linalg.lstsq(variables, table["npl_change"].to_numpy(), rcond=None)[0]
    return dict(zip(columns, (float(value) for value in coefficients[1:]), strict=True))


def fit_sensitivity(panel: pd.DataFrame, macro: pd.DataFrame) -> CreditSensitivity:
    """Une variable au mauvais signe sort du modèle, et les autres sont réestimées sans elle."""
    table = yearly_changes(panel, macro)
    columns = ["gdp_gap", "unemployment_change", "rate_change"]
    fitted = _least_squares(table, columns)
    if fitted["rate_change"] < 0:
        columns.remove("rate_change")
        fitted = _least_squares(table, columns)
    return CreditSensitivity(
        gdp_growth=min(fitted.get("gdp_gap", 0.0), 0.0),
        unemployment=max(fitted.get("unemployment_change", 0.0), 0.0),
        policy_rate=max(fitted.get("rate_change", 0.0), 0.0),
    )


def macro_years() -> dict[int, MacroYear]:
    """Les années macroéconomiques, pour rejouer une crise réelle."""
    return {
        int(year): MacroYear(
            row["gdp_growth"], row["unemployment"], row["short_rate"], row["equity_return"]
        )
        for year, row in read_macro().iterrows()
    }


@lru_cache(maxsize=1)
def macro_history() -> MacroHistory:
    """La covariance des mouvements annuels, dans l'ordre de `CORRELATED` (F-ST-12)."""
    macro = read_macro()
    moves = pd.DataFrame(
        {
            "gdp": macro["gdp_growth"] - macro["gdp_growth"].mean(),
            "unemployment": macro["unemployment"].diff(),
            "rate": macro["short_rate"].diff(),
            "equity": macro["equity_return"] - macro["equity_return"].mean(),
        }
    ).dropna()
    return MacroHistory(covariance=np.cov(moves.to_numpy(), rowvar=False))


@lru_cache(maxsize=1)
def reference_sensitivity() -> CreditSensitivity:
    """Les fichiers font partie de l'image : une seule estimation suffit."""
    return fit_sensitivity(read_panel(), read_macro())
