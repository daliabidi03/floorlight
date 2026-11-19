"""Les banques du stress test européen 2025, stressables par notre chaîne (EXT-172, EXT-173).

Écrit deux petits extraits versionnés, lus sans `data/` en conteneur comme en CI :

- `app/data/eba-banks.csv` : pour chaque banque du stress test 2025 de l'EBA, son bilan, son
  compte de résultat, ses fonds propres CET1 et ses actifs pondérés de fin 2024, lus dans
  l'exercice de transparence 2025 de l'EBA (`tr_oth.csv`, période 202412), en millions d'euros.
- `app/data/eba-exposures.csv` : les expositions de fin 2024 du recalage face à l'EBA (EXT-173,
  F-ST-32) : crédit par catégorie (entreprises, immobilier résidentiel, autre détail ; tables
  `tr_cre.csv`), dette souveraine à la juste valeur par pays émetteur, pondérée par la durée
  approchée de sa tranche d'échéance (`tr_sov.csv`), actifs pondérés des risques de marché et
  opérationnel (`tr_oth.csv`). Rien de la table des résultats du stress test n'y entre.
- `app/data/eba-adverse-2025.csv` : le scénario adverse officiel, pays par pays, en écart au
  scénario de base, lu dans le classeur du Comité européen du risque systémique (ESRB) publié le
  20/01/2025. Croissance, chômage, inflation, taux longs : adverse moins base ; prix de
  l'immobilier résidentiel : écart cumulé à la base ; actions de l'Union et pétrole : écart au
  point de départ, tel que publié.

Le classeur est lu comme ce qu'il est, un zip de XML, avec `defusedxml` : un fichier téléchargé
ne peut pas déclencher d'attaque XML.

    uv run --project ../../libs/datasets python -m app.commands.build_eba_panel ../../data
"""

import csv
import re
import sys
import zipfile
from collections import defaultdict
from collections.abc import Iterator
from pathlib import Path
from xml.etree.ElementTree import Element

from defusedxml import ElementTree

DATA = Path(__file__).resolve().parents[1] / "data"
BANKS_OUTPUT = DATA / "eba-banks.csv"
EXPOSURES_OUTPUT = DATA / "eba-exposures.csv"
SCENARIO_OUTPUT = DATA / "eba-adverse-2025.csv"
SUPERVISORY = DATA / "supervisory-results.csv"
TRANSPARENCY_FOLDER = "raw/risk-lab/banking/eba-2025/transparency-2025"
TRANSPARENCY = f"{TRANSPARENCY_FOLDER}/tr_oth.csv"
SCENARIO = "raw/risk-lab/banking/eba-2025/scenario-2025/macrofinancial-scenario.xlsx"
PERIOD = "202412"
YEARS = (2025, 2026, 2027)
PERCENT = 100.0
DECIMALS = 3

# Les lignes du fichier de transparence (dictionnaire SDD.xlsx de l'EBA)
SIMPLE_ITEMS = {
    "TOTAL_ASSETS": "2521010",
    "CASH": "2521001",
    "CET1_CAPITAL": "2520143",
    "RISK_EXPOSURE": "2520138",
    "CET1_RATIO": "2520146",
    "TOTAL_EQUITY": "2521216",
    "INTEREST_INCOME": "2520301",
    "INTEREST_EXPENSE": "2520304",
    "NET_FEES": "2520309",
    "ADMINISTRATIVE_EXPENSES": "2520317",
    "DEPRECIATION": "2520318",
    "IMPAIRMENT": "2520324",
    "NET_INCOME": "2520335",
}
# Titres réévalués au marché dont la baisse touche les fonds propres : à la juste valeur par
# résultat sans être de transaction, et par capitaux propres. Sont écartés : les actifs de
# transaction (surtout des dérivés compensés au passif, suivis par le risque de marché de l'EBA),
# les actifs désignés à la juste valeur (désignés pour compenser un passif réévalué de même, comme
# les prêts hypothécaires danois et leurs obligations) et les titres au coût amorti (IFRS 9).
SECURITIES_ITEMS = ("2521003", "2521005")
LOANS_GROSS = "2521019"
LOANS_IMPAIRMENT = "2521029"
OTHER_INCOME_ITEMS = ("2520308", "2520310", "2520311", "2520312", "2520313", "2520314", "2520315")
DEPOSITS_ITEM = "2521215"
DEPOSITS = "30"
CURRENT_ACCOUNTS = "31"
# Les dépôts de la clientèle : ni banques centrales (101) ni établissements de crédit (201)
INTERBANK_COUNTERPARTIES = {"101", "201"}
STAGE_3 = "3"

# Expositions de crédit (dictionnaire SDD.xlsx, métadonnées TR_Metadata.xlsx)
ORIGINAL_EXPOSURE = "2520501"
BY_CLASS = "2520502"
IRB_RETAIL_BY_TYPE = "2520505"
STANDARDISED, INTERNAL_MODELS = "1", "2"
PORTFOLIO_CODES = {STANDARDISED: "EXPOSURE_SA", INTERNAL_MODELS: "EXPOSURE_IRB"}
# Catégorie d'exposition -> notre segment ; le détail de l'IRB vient de 2520505
CLASS_SEGMENTS = {"303": "CORPORATE", "501": "MORTGAGE", "404": "RETAIL"}
IRB_RETAIL_SEGMENTS = {"406": "MORTGAGE", "409": "RETAIL", "410": "RETAIL"}
NO_BREAKDOWN = "0"
# Dette souveraine à la juste valeur hors transaction : désignée, et par capitaux propres
SOVEREIGN_FAIR_VALUE_ITEMS = ("2520813", "2520814")
# Milieu de chaque tranche d'échéance, en années : la durée approchée (F-ST-32)
MATURITY_MIDPOINTS = {"1": 0.125, "2": 0.625, "3": 1.5, "4": 2.5, "5": 4.0, "6": 7.5, "7": 12.5}
RISK_TYPE_ITEMS = {"2520210": "MARKET_RWA", "2520215": "OPERATIONAL_RWA"}

NS = {"main": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
RELATIONS = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id"


def _sheets(path: Path) -> dict[str, list[list[str]]]:
    """Chaque feuille du classeur, en lignes de textes (cellules vides : chaîne vide)."""
    with zipfile.ZipFile(path) as book:
        shared = [
            "".join(node.itertext())
            for node in ElementTree.fromstring(book.read("xl/sharedStrings.xml")).findall(
                "main:si", NS
            )
        ]
        workbook = ElementTree.fromstring(book.read("xl/workbook.xml"))
        links = ElementTree.fromstring(book.read("xl/_rels/workbook.xml.rels"))
        targets = {link.get("Id"): link.get("Target") for link in links}
        sheets: dict[str, list[list[str]]] = {}
        listed = workbook.find("main:sheets", NS)
        for sheet in [] if listed is None else list(listed):
            target = str(targets[sheet.get(RELATIONS)]).lstrip("/").removeprefix("xl/")
            root = ElementTree.fromstring(book.read(f"xl/{target}"))
            sheets[str(sheet.get("name"))] = [
                _row(row, shared) for row in root.iter(f"{{{NS['main']}}}row")
            ]
    return sheets


def _row(row: Element, shared: list[str]) -> list[str]:
    cells: dict[int, str] = {}
    for cell in row.findall("main:c", NS):
        column = re.sub(r"\d", "", str(cell.get("r")))
        index = 0
        for letter in column:
            index = index * 26 + ord(letter) - ord("A") + 1
        value = cell.find("main:v", NS)
        text = "" if value is None or value.text is None else value.text
        cells[index - 1] = shared[int(text)] if cell.get("t") == "s" and text else text
    return [cells.get(index, "") for index in range(max(cells, default=-1) + 1)]


def _country_rows(rows: list[list[str]]) -> Iterator[tuple[str, list[float]]]:
    """Les lignes de pays : colonne vide, nom, code ISO à deux lettres, puis les nombres."""
    for row in rows:
        if len(row) > 3 and re.fullmatch(r"[A-Z]{2}", row[2].strip()) and row[3]:
            yield row[2].strip(), [float(value) for value in row[3:] if value != ""]


def _named_row(rows: list[list[str]], name: str) -> list[float]:
    """Les trois années qui suivent un libellé, où qu'il soit dans sa ligne."""
    for row in rows:
        labels = [cell.strip() for cell in row]
        if name in labels:
            after = row[labels.index(name) + 1 :]
            return [float(value) for value in after if value != ""][: len(YEARS)]
    raise KeyError(name)


def _cumulative_gap(baseline: list[float], adverse: list[float]) -> list[float]:
    """L'écart cumulé d'un prix à sa trajectoire de base, en % (croissances annuelles en %)."""
    gaps, base_level, adverse_level = [], 1.0, 1.0
    for base, stressed in zip(baseline, adverse, strict=True):
        base_level *= 1 + base / PERCENT
        adverse_level *= 1 + stressed / PERCENT
        gaps.append((adverse_level / base_level - 1) * PERCENT)
    return gaps


def scenario_rows(path: Path) -> list[list[str]]:
    sheets = _sheets(path)
    paths: dict[str, dict[str, list[float]]] = defaultdict(dict)
    # Historique 2024, base 2025-2027, adverse 2025-2027
    for sheet, variable in (
        ("GDP", "GDP_GROWTH"),
        ("Unemployment", "UNEMPLOYMENT"),
        ("HICP", "INFLATION"),
    ):
        for country, values in _country_rows(sheets[sheet]):
            base, adverse = values[1:4], values[4:7]
            paths[country][variable] = [a - b for a, b in zip(adverse, base, strict=True)]
    for country, values in _country_rows(sheets["RRE prices"]):
        paths[country]["COLLATERAL_VALUE"] = _cumulative_gap(values[1:4], values[4:7])
    # Départ moyen et de fin 2024, base 2025-2027, adverse 2025-2027
    for country, values in _country_rows(sheets["Long-term rates"]):
        if len(values) >= 8:
            base, adverse = values[2:5], values[5:8]
            paths[country]["POLICY_RATE"] = [a - b for a, b in zip(adverse, base, strict=True)]
    equities = _named_row(sheets["Stock prices"], "European Union")
    oil = _named_row(sheets["ForeignDemandall"], "Oil prices")
    rows = []
    for country in sorted(paths):
        for variable, values in sorted({**paths[country], "EQUITY_MARKET": equities}.items()):
            rows.append([country, variable, *(f"{value:.{DECIMALS}f}" for value in values)])
        rows.append([country, "OIL_PRICE", *(f"{value:.{DECIMALS}f}" for value in oil)])
    return rows


def _stress_test_banks() -> dict[str, tuple[str, str]]:
    """Les banques du stress test 2025 de l'EBA : identifiant LEI, nom et pays publiés."""
    with SUPERVISORY.open(encoding="utf-8") as file:
        return {
            row["identifier"].removeprefix("LEI ").strip(): (row["bank_name"], row["country"])
            for row in csv.DictReader(file)
            if row["authority"] == "EBA"
        }


def bank_rows(path: Path) -> list[list[str]]:
    banks = _stress_test_banks()
    values: dict[str, dict[str, float]] = defaultdict(lambda: defaultdict(float))
    simple = {item: code for code, item in SIMPLE_ITEMS.items()}
    with path.open(encoding="utf-8") as file:
        for row in csv.DictReader(file):
            lei = row["LEI_Code"]
            if row["Period"] != PERIOD or lei not in banks or row["Amount"] in {"", "NA"}:
                continue
            item, amount = row["Item"], float(row["Amount"])
            stage, fair_value = row["ASSETS_Stages"], row["ASSETS_FV"]
            bank = values[lei]
            if item in simple and fair_value == "0":
                bank[simple[item]] = amount
            elif item in SECURITIES_ITEMS and fair_value == "0":
                bank["SECURITIES"] += amount
            elif item == LOANS_GROSS:
                bank["LOANS_GROSS"] += amount
                if stage == STAGE_3:
                    bank["NPL_GROSS"] = amount
            elif item == LOANS_IMPAIRMENT:
                bank["LOANS_IMPAIRMENT"] += amount
                if stage == STAGE_3:
                    bank["NPL_IMPAIRMENT"] = amount
            elif item in OTHER_INCOME_ITEMS:
                bank["OTHER_INCOME"] += amount
            elif item == DEPOSITS_ITEM and row["Exposure"] not in INTERBANK_COUNTERPARTIES:
                instrument = row["Financial_instruments"]
                if instrument == DEPOSITS and row["Exposure"] != "0":
                    bank["DEPOSITS"] += amount
                elif instrument == CURRENT_ACCOUNTS and row["Exposure"] != "0":
                    bank["DEMAND_DEPOSITS"] += amount
    rows = []
    for lei in sorted(values, key=lambda key: banks[key][0]):
        name, country = banks[lei]
        for code, amount in sorted(values[lei].items()):
            rows.append([lei, name, country, code, f"{amount:.{DECIMALS}f}"])
    return rows


def _amount(text: str) -> float | None:
    return None if text in {"", "NA"} else float(text)


def _credit_exposures(path: Path, banks: set[str], values: dict[str, dict[str, float]]) -> None:
    with path.open(encoding="utf-8") as file:
        for row in csv.DictReader(file):
            amount = _amount(row["Amount"])
            if (
                row["Period"] != PERIOD
                or row["LEI_Code"] not in banks
                or amount is None
                or any(
                    row[column] != NO_BREAKDOWN
                    for column in ("Country", "Status", "Perf_Status", "NACE_codes")
                )
            ):
                continue
            item, portfolio, exposure = row["Item"], row["Portfolio"], row["Exposure"]
            bank = values[row["LEI_Code"]]
            if item == ORIGINAL_EXPOSURE and portfolio in PORTFOLIO_CODES:
                bank[PORTFOLIO_CODES[portfolio]] += amount
            elif item == BY_CLASS and exposure in CLASS_SEGMENTS:
                # Le détail de l'IRB est pris par type, plus bas
                if not (portfolio == INTERNAL_MODELS and CLASS_SEGMENTS[exposure] == "RETAIL"):
                    bank[CLASS_SEGMENTS[exposure]] += amount
            elif item == IRB_RETAIL_BY_TYPE and exposure in IRB_RETAIL_SEGMENTS:
                bank[IRB_RETAIL_SEGMENTS[exposure]] += amount


def _sovereign_exposures(
    path: Path, banks: set[str], countries: dict[str, str], values: dict[str, dict[str, float]]
) -> None:
    with path.open(encoding="utf-8") as file:
        for row in csv.DictReader(file):
            amount = _amount(row["Amount"])
            if (
                row["Period"] != PERIOD
                or row["LEI_Code"] not in banks
                or row["Item"] not in SOVEREIGN_FAIR_VALUE_ITEMS
                or row["Maturity"] not in MATURITY_MIDPOINTS
                or not amount
            ):
                continue
            issuer = countries.get(row["Country"])
            if issuer is None:
                continue
            duration = MATURITY_MIDPOINTS[row["Maturity"]]
            values[row["LEI_Code"]][f"SOVEREIGN_DURATION_{issuer}"] += amount * duration


def _risk_types(path: Path, banks: set[str], values: dict[str, dict[str, float]]) -> None:
    with path.open(encoding="utf-8") as file:
        for row in csv.DictReader(file):
            amount = _amount(row["Amount"])
            if row["Period"] == PERIOD and row["LEI_Code"] in banks and amount is not None:
                code = RISK_TYPE_ITEMS.get(row["Item"])
                if code is not None:
                    values[row["LEI_Code"]][code] = amount


def _issuer_countries(metadata: Path) -> dict[str, str]:
    """Code pays de l'EBA -> code ISO à deux lettres (feuille Country des métadonnées)."""
    rows = _sheets(metadata)["Country"][1:]
    return {
        row[0]: row[2]
        for row in rows
        if len(row) > 2 and row[0] not in {"", NO_BREAKDOWN} and re.fullmatch(r"[A-Z]{2}", row[2])
    }


def exposure_rows(folder: Path) -> list[list[str]]:
    """Les expositions de fin 2024 des banques du stress test, en millions d'euros (F-ST-32)."""
    banks = set(_stress_test_banks())
    values: dict[str, dict[str, float]] = defaultdict(lambda: defaultdict(float))
    _credit_exposures(folder / "tr_cre.csv", banks, values)
    _sovereign_exposures(
        folder / "tr_sov.csv", banks, _issuer_countries(folder / "TR_Metadata.xlsx"), values
    )
    _risk_types(folder / "tr_oth.csv", banks, values)
    return [
        [lei, code, f"{amount:.{DECIMALS}f}"]
        for lei in sorted(values)
        for code, amount in sorted(values[lei].items())
    ]


def main(data_root: str) -> None:
    root = Path(data_root)
    with BANKS_OUTPUT.open("w", encoding="utf-8", newline="") as file:
        writer = csv.writer(file, lineterminator="\n")
        writer.writerow(["lei", "name", "country", "code", "value"])
        writer.writerows(bank_rows(root / TRANSPARENCY))
    with EXPOSURES_OUTPUT.open("w", encoding="utf-8", newline="") as file:
        writer = csv.writer(file, lineterminator="\n")
        writer.writerow(["lei", "code", "value"])
        writer.writerows(exposure_rows(root / TRANSPARENCY_FOLDER))
    with SCENARIO_OUTPUT.open("w", encoding="utf-8", newline="") as file:
        writer = csv.writer(file, lineterminator="\n")
        writer.writerow(["country", "variable", *(str(year) for year in YEARS)])
        writer.writerows(scenario_rows(root / SCENARIO))


if __name__ == "__main__":
    main(sys.argv[1])
