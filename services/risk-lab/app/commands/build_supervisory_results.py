"""Les résultats officiels publiés, banque par banque, par l'EBA, la Réserve fédérale et la Banque
d'Angleterre (EXT-136, EXT-184).

Écrit `app/data/supervisory-results.csv`, un petit extrait versionné : les banques
internationales s'affichent sans `data/`, en conteneur comme en CI. Rien n'est recalculé par
notre chaîne : ce sont les chiffres des superviseurs.

- **EBA, stress test européen 2025** (publié le 01/08/2025) : toutes les banques de l'exercice.
  Lu dans `data/raw` (fichier `TRA_OTH.csv`, téléchargé par `task data:ml`). Mesure retenue :
  le ratio CET1 « fully loaded », depuis le point de départ retraité de fin 2024, comme dans le
  communiqué de l'EBA. Le fichier ne donne pas de minimum : il est **calculé** (le plus bas des
  trois années du scénario adverse), et marqué comme tel.
- **Réserve fédérale, stress test 2026** (résultats du 24/06/2026) : toutes les banques de
  l'exercice, scénario sévèrement adverse. Le minimum est **publié** par la Réserve fédérale.
- **Banque d'Angleterre, Bank Capital Stress Test 2025** (publié le 02/12/2025, dans le rapport
  sur la stabilité financière de décembre 2025, annexe 2, tableau A2.1, p. 146) : les sept banques
  de l'exercice. La Banque d'Angleterre ne publie ni fichier de données ni ratio de fin de
  scénario : les chiffres sont **relevés à la main** dans le tableau (EXT-184) ; le départ est le
  ratio de fin 2024 hors mesures transitoires IFRS 9, le minimum celui **publié** après les
  mesures de gestion jugées crédibles.

    uv run --project ../../libs/datasets python -m app.commands.build_supervisory_results ../../data
"""

import io
import sys
import urllib.request
from pathlib import Path

import pandas as pd

OUTPUT = Path(__file__).resolve().parents[1] / "data" / "supervisory-results.csv"
EBA_FILE = "raw/risk-lab/banking/eba-2025/stress-test-2025/TRA_OTH.csv"
FED_URL = "https://www.federalreserve.gov/supervisionreg/files/public_results_DFAST_2026.csv"
FED_EXERCISE = "2026 Stress Test"
# Codes du dictionnaire de l'EBA (Data_Dictionary.xlsx, feuille des items)
CET1_FULLY_LOADED = 2531009
LEVERAGE = 2531012
RISK_WEIGHTED_ASSETS = 2531007
RESTATED_START = 11
ADVERSE = 3
START_PERIOD = 202412
ADVERSE_PERIODS = (202512, 202612, 202712)
PERCENT = 100.0
# Le nom de l'agrégat de la Réserve fédérale : il n'est pas une banque
FED_AGGREGATE_PREFIX = "32 participating"
COLUMNS = [
    "authority",
    "exercise",
    "published_on",
    "scenario",
    "bank_name",
    "country",
    "identifier",
    "cet1_start_percent",
    "cet1_end_percent",
    "cet1_min_percent",
    "cet1_min_origin",
    "leverage_start_percent",
    "leverage_min_percent",
    "rwa_start",
    "rwa_unit",
]


def _eba(data: Path) -> pd.DataFrame:
    frame = pd.read_csv(data / EBA_FILE, dtype={"LEI_Code": str})
    frame = frame[frame["Item"].isin([CET1_FULLY_LOADED, LEVERAGE, RISK_WEIGHTED_ASSETS])]
    rows = []
    for (lei, name, country), bank in frame.groupby(["LEI_Code", "Bank_name", "Country_code"]):

        def value(item: int, scenario: int, period: int, of: pd.DataFrame = bank) -> float:
            found = of[
                (of["Item"] == item) & (of["Scenario"] == scenario) & (of["Period"] == period)
            ]
            return float(found["Amount"].iloc[0]) if len(found) else float("nan")

        adverse = [value(CET1_FULLY_LOADED, ADVERSE, period) for period in ADVERSE_PERIODS]
        leverage = [value(LEVERAGE, ADVERSE, period) for period in ADVERSE_PERIODS]
        rows.append(
            {
                "authority": "EBA",
                "exercise": "Stress test européen 2025",
                "published_on": "2025-08-01",
                "scenario": "Adverse",
                "bank_name": name,
                "country": country,
                "identifier": f"LEI {lei}",
                "cet1_start_percent": value(CET1_FULLY_LOADED, RESTATED_START, START_PERIOD)
                * PERCENT,
                "cet1_end_percent": adverse[-1] * PERCENT,
                "cet1_min_percent": min(adverse) * PERCENT,
                "cet1_min_origin": "COMPUTED",
                "leverage_start_percent": value(LEVERAGE, RESTATED_START, START_PERIOD) * PERCENT,
                "leverage_min_percent": min(leverage) * PERCENT,
                "rwa_start": value(RISK_WEIGHTED_ASSETS, RESTATED_START, START_PERIOD),
                "rwa_unit": "M EUR",
            }
        )
    return pd.DataFrame(rows)


def _fed() -> pd.DataFrame:
    request = urllib.request.Request(FED_URL, headers={"User-Agent": "floorlight-datasets"})
    with urllib.request.urlopen(request, timeout=60) as response:  # noqa: S310
        frame = pd.read_csv(io.BytesIO(response.read()))
    frame = frame[frame["exercise_name"] == FED_EXERCISE]
    frame = frame[~frame["disclosure_legal_name"].str.startswith(FED_AGGREGATE_PREFIX)]
    return pd.DataFrame(
        {
            "authority": "FED",
            "exercise": "Stress test de la Réserve fédérale 2026",
            "published_on": "2026-06-24",
            "scenario": "Sévèrement adverse",
            "bank_name": frame["disclosure_legal_name"],
            "country": "US",
            "identifier": "RSSD " + frame["id_rssd"].astype("Int64").astype(str),
            "cet1_start_percent": frame["common_equity_tier1_actual_rat"],
            "cet1_end_percent": frame["common_equity_tier1_end_rat"],
            "cet1_min_percent": frame["common_equity_tier1_min_rat"],
            "cet1_min_origin": "PUBLISHED",
            "leverage_start_percent": frame["supp_leverage_actual_rat"],
            "leverage_min_percent": frame["supp_leverage_min_rat"],
            "rwa_start": frame["rwa_standardized_appr_actual_amt"],
            "rwa_unit": "Md USD",
        }
    )


BOE_EXERCISE = "Bank Capital Stress Test 2025 de la Banque d'Angleterre"
BOE_PAGE = 146
# Tableau A2.1, p. 146 : CET1 au 31/12/2024 hors transitoire IFRS 9, CET1 au plus bas après les
# mesures de gestion, levier au 31/12/2024, levier au plus bas (en %). Relevé le 20/11/2026.
BOE_RESULTS = (
    ("Barclays", 13.5, 9.3, 5.0, 4.2),
    ("HSBC", 14.9, 11.9, 5.6, 5.1),
    ("Lloyds Banking Group", 14.2, 10.9, 5.5, 4.6),
    ("Nationwide", 19.5, 14.5, 5.2, 4.8),
    ("NatWest Group", 13.6, 11.1, 5.0, 4.7),
    ("Santander UK", 14.8, 10.3, 4.9, 3.9),
    ("Standard Chartered", 14.2, 9.8, 4.8, 4.6),
)


def _boe() -> pd.DataFrame:
    """Les sept banques du stress test de la Banque d'Angleterre, telles que publiées."""
    return pd.DataFrame(
        [
            {
                "authority": "BOE",
                "exercise": BOE_EXERCISE,
                "published_on": "2025-12-02",
                "scenario": "Scénario du stress test 2025",
                "bank_name": name,
                "country": "GB",
                "identifier": f"BOE {name}",
                "cet1_start_percent": start,
                # Non publié : la Banque d'Angleterre ne donne que le départ et le plus bas
                "cet1_end_percent": None,
                "cet1_min_percent": minimum,
                "cet1_min_origin": "PUBLISHED",
                "leverage_start_percent": leverage_start,
                "leverage_min_percent": leverage_min,
                "rwa_start": None,
                "rwa_unit": "",
            }
            for name, start, minimum, leverage_start, leverage_min in BOE_RESULTS
        ]
    )


def main(data: Path) -> None:
    table = pd.concat([_eba(data), _fed(), _boe()], ignore_index=True)[COLUMNS]
    table = table.sort_values(["authority", "bank_name"])
    # Une case vide (fin de scénario non publiée par la Banque d'Angleterre) ne change pas le
    # format des autres chiffres de la colonne
    for column in ("cet1_end_percent", "rwa_start"):
        table[column] = pd.to_numeric(table[column])
    table.to_csv(OUTPUT, index=False, float_format="%.4f")
    sys.stdout.write(f"{len(table)} banques écrites dans {OUTPUT.name}\n")


if __name__ == "__main__":
    main(Path(sys.argv[1]))
