"""Prépare les données versionnées des modèles de stress (ADR-037 D2), sur le poste.

Lit la table FDIC et les taux H.15 préparés par `task data:ml`, questionne la Banque mondiale, et
écrit deux fichiers légers dans `app/data/`. Les modèles tournent ensuite sans `data/`, ni en
conteneur ni en CI :

    uv run --project ../../libs/datasets python -m app.commands.build_stress_panel ../../data
"""

import json
import sys
import urllib.request
from pathlib import Path

import pandas as pd

BANKS_PER_SIZE_CLASS = 100
SIZE_CLASSES = 4
SEED = 20261106
FIRST_YEAR = 2001
LAST_YEAR = 2025
MIN_YEARS = 5
SHORT_RATE_MONTHS = 3
OUTPUT = Path(__file__).resolve().parents[1] / "data"
WORLD_BANK_URL = (
    "https://api.worldbank.org/v2/country/USA/indicator/{indicator}"
    "?format=json&date={first}:{last}&per_page=60"
)
WORLD_BANK_INDICATORS = {
    "gdp_growth": "NY.GDP.MKTP.KD.ZG",
    "unemployment": "SL.UEM.TOTL.ZS",
    "equity_return": "CM.MKT.INDX.ZG",
}
PANEL_COLUMNS = {
    "noncurrent_loans_ratio_percent": "npl_percent",
    "net_charge_offs_ratio_percent": "charge_offs_percent",
    "roa_percent": "roa_percent",
    "total_capital_ratio_percent": "capital_percent",
}


def _year_end_panel(data: Path) -> pd.DataFrame:
    """Une ligne par banque et par fin d'année, sur un échantillon stratifié par taille.

    Toutes les banques présentes au moins 5 ans sont candidates, y compris celles qui ont disparu
    pendant la crise : garder les seules survivantes rendrait 2008 trop douce.
    """
    table = pd.read_parquet(data / "processed/risk-lab/banking/fdic/bank_quarters.parquet")
    table = table[table["report_date"].dt.month == 12].copy()
    table["year"] = table["report_date"].dt.year
    table = table[table["year"].between(FIRST_YEAR, LAST_YEAR)]
    years = table.groupby("cert")["year"].transform("count")
    table = table[years >= MIN_YEARS]
    sizes = table.groupby("cert")["total_assets_thousand_usd"].median()
    classes = pd.qcut(sizes, SIZE_CLASSES, labels=False)
    chosen = (
        classes.reset_index()
        .groupby("total_assets_thousand_usd", group_keys=False)
        .sample(BANKS_PER_SIZE_CLASS, random_state=SEED)["cert"]
    )
    panel = table[table["cert"].isin(chosen)]
    panel = panel[["cert", "year", *PANEL_COLUMNS]].rename(columns=PANEL_COLUMNS).dropna()
    return panel.sort_values(["cert", "year"]).round(3)


def _world_bank(indicator: str) -> dict[int, float]:
    url = WORLD_BANK_URL.format(indicator=indicator, first=FIRST_YEAR - 1, last=LAST_YEAR)
    request = urllib.request.Request(url, headers={"User-Agent": "floorlight-datasets"})  # noqa: S310
    with urllib.request.urlopen(request, timeout=30) as response:  # noqa: S310
        rows = json.load(response)[1]
    return {int(row["date"]): float(row["value"]) for row in rows if row["value"] is not None}


def _macro(data: Path) -> pd.DataFrame:
    rates = pd.read_parquet(
        data / "processed/ai/markets/fed-h15/treasury_constant_maturities.parquet"
    )
    rates = rates[rates["maturity_months"] == SHORT_RATE_MONTHS].copy()
    rates["year"] = rates["date"].dt.year
    yearly = rates.groupby("year")["rate_percent"].mean()
    table = pd.DataFrame({"short_rate": yearly})
    for name, indicator in WORLD_BANK_INDICATORS.items():
        table[name] = pd.Series(_world_bank(indicator))
    table = table.loc[FIRST_YEAR - 1 : LAST_YEAR].dropna().round(3)
    return table.reset_index()


def main() -> None:
    data = Path(sys.argv[1])
    panel = _year_end_panel(data)
    panel.to_csv(OUTPUT / "fdic-panel.csv.gz", index=False)
    macro = _macro(data)
    macro.to_csv(OUTPUT / "macro-usa.csv", index=False)
    sys.stdout.write(f"{len(panel)} lignes, {panel['cert'].nunique()} banques ; {macro}\n")


if __name__ == "__main__":
    main()
