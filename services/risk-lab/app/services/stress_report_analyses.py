"""La partie « Ce qu'un superviseur regarde » du rapport PDF (EXT-141).

Elle reprend les analyses enregistrées avec le test : un rapport rouvert plus tard redonne les
mêmes chiffres qu'à l'écran. Un test plus ancien, sans ces analyses, n'a pas cette partie.
"""

from collections.abc import Mapping
from typing import Any

from reportlab.lib.units import mm
from reportlab.platypus import Flowable, PageBreak, Paragraph, Spacer

from app.domain.stress_transparency import worked_example
from app.ml.reference_satellite import reference_sensitivity
from app.services.bank_catalogue import load_catalogue
from app.services.stress_report_layout import paragraph, rate, table, xml

Styles = Mapping[str, Any]
TOP_TORNADO_BARS = 3
AUTHORITY_LABELS = {
    "EBA": "EBA 2025 (adverse)",
    "FED": "Fed 2026 (sév. adverse)",
    "BOE": "Banque d'Angleterre 2025",
}


def _names(run: Mapping[str, Any]) -> dict[str, str]:
    return {bank["bank_code"]: bank["bank_name"] for bank in run["banks"]}


def _number(value: float, digits: int = 1) -> str:
    return f"{value:.{digits}f}".replace(".", ",")


def _severity_rows(run: Mapping[str, Any], names: Mapping[str, str]) -> list[list[object]]:
    levels = run["severity_levels"]
    rows: list[list[object]] = [
        ["Banque", *(f"{level['label']} (x{_number(level['factor'])})" for level in levels)]
    ]
    for index, code in enumerate(names):
        cells = []
        for level in levels:
            bank = level["banks"][index]
            mark = " : fragile" if bank["is_fragile"] else ""
            cells.append(f"{rate(bank['lowest_solvency'])}{mark}")
        rows.append([names[code], *cells])
    return rows


def _breaking_rows(run: Mapping[str, Any], names: Mapping[str, str]) -> list[list[object]]:
    rows: list[list[object]] = [["Banque", "Solvabilité de départ", "Multiple du scénario"]]
    for point in run["breaking_points"]:
        if point["is_already_below"]:
            multiple = "déjà sous le minimum"
        elif point["multiple"] is None:
            multiple = "résiste à 8 fois"
        else:
            multiple = f"x{_number(point['multiple'], 2)}"
        rows.append([names[point["bank_code"]], rate(point["starting_solvency"]), multiple])
    return rows


def _tornado_rows(run: Mapping[str, Any], names: Mapping[str, str]) -> list[list[object]]:
    rows: list[list[object]] = [["Banque", "Variable", "Choc type", "Solvabilité (points)"]]
    for tornado in run["tornadoes"]:
        for bar in tornado["bars"][:TOP_TORNADO_BARS]:
            unit = "pt" if bar["unit"] == "points" else "%"
            rows.append(
                [
                    names[tornado["bank_code"]],
                    bar["label"],
                    f"{_number(bar['standard_shock'], 0)} {unit}",
                    _number(bar["adverse_change"], 2),
                ]
            )
    return rows


def _credit_rows(run: Mapping[str, Any], names: Mapping[str, str]) -> list[list[object]]:
    rows: list[list[object]] = [
        [
            "Banque",
            "PD de départ",
            "PD au pire",
            "Perte attendue au pire",
            "Fréquence",
            "Perte 1/1 000",
        ]
    ]
    for risk in run["credit"]:
        worst = max(risk["years"], key=lambda year: year["probability_of_default"])
        period = worst["return_period_years"]
        frequency = (
            "plus d'un million d'années" if period >= 1e6 else f"1 an sur {_number(period, 0)}"
        )
        rows.append(
            [
                names[risk["bank_code"]],
                rate(risk["through_the_cycle_pd"], 2),
                rate(worst["probability_of_default"], 2),
                f"{_number(worst['expected_loss'], 0)} MDT",
                frequency,
                f"{_number(risk['regulatory_quantile_loss'], 0)} MDT",
            ]
        )
    return rows


def _liquidity_rows(run: Mapping[str, Any], names: Mapping[str, str]) -> list[list[object]]:
    rows: list[list[object]] = [
        ["Banque", "LCR (départ → plus bas)", "Crédits / dépôts (→ plus haut)"]
    ]
    for item in run["liquidity"]:
        lcr = (
            "non publié"
            if item["lcr_start"] is None
            else f"{rate(item['lcr_start'])} → {rate(item['lowest_lcr'])}"
        )
        rows.append(
            [
                names[item["bank_code"]],
                lcr,
                f"{rate(item['loan_to_deposit_start'])} → {rate(item['highest_loan_to_deposit'])}",
            ]
        )
    return rows


def _peer_rows(run: Mapping[str, Any], names: Mapping[str, str]) -> list[list[object]]:
    rows: list[list[object]] = [["Banque", "Baisse (points)", *AUTHORITY_LABELS.values()]]
    for peers in run["peers"]:
        cells = []
        for position in peers["positions"]:
            share = round(position["share_less_hit"] * 100)
            cells.append(
                f"plus forte que {share} % ; médiane {_number(position['median_depletion'])} pt"
            )
        rows.append([names[peers["bank_code"]], _number(peers["depletion"]), *cells])
    return rows


def analyses_section(run: Mapping[str, Any], st: Styles, width: float) -> list[Flowable]:
    """Partie 5 : ce qu'un superviseur regarde, quand le test porte ces analyses."""
    if not run.get("severity_levels"):
        return []
    names = _names(run)
    example_bank = load_catalogue().find("CONVENTIONAL-SECTOR")
    steps: list[list[object]] = [["Étape", "Formule", "Exemple chiffré"]]
    if example_bank is not None:
        for step in worked_example(example_bank, reference_sensitivity()):
            steps.append(
                [
                    Paragraph(xml(step.title), st["cell"]),
                    Paragraph(xml(step.formula), st["cell"]),
                    Paragraph(xml(step.example), st["cell"]),
                ]
            )
    return [
        PageBreak(),
        paragraph("5. Ce qu'un superviseur regarde", st["title"]),
        paragraph("Les trois niveaux de sévérité : solvabilité au plus bas", st["heading"]),
        table(_severity_rows(run, names), [width * 0.31] + [width * 0.23] * 3),
        Spacer(1, 3 * mm),
        paragraph(
            "Le point de rupture : combien de fois ce scénario pour passer sous 10 %", st["heading"]
        ),
        table(_breaking_rows(run, names), [width * 0.4, width * 0.3, width * 0.3]),
        Spacer(1, 3 * mm),
        paragraph("Ce qui pèse le plus : un choc type par variable (tornade)", st["heading"]),
        table(_tornado_rows(run, names), [width * 0.34, width * 0.26, width * 0.16, width * 0.24]),
        Spacer(1, 3 * mm),
        paragraph("Le risque de crédit (Vasicek, Bâle II)", st["heading"]),
        table(_credit_rows(run, names), [width * 0.24] + [width * 0.152] * 5),
        Spacer(1, 3 * mm),
        paragraph("La liquidité sous stress", st["heading"]),
        table(_liquidity_rows(run, names), [width * 0.34, width * 0.33, width * 0.33]),
        Spacer(1, 3 * mm),
        paragraph("Face aux résultats publiés de l'EBA et de la Réserve fédérale", st["heading"]),
        table(_peer_rows(run, names), [width * 0.28, width * 0.12, width * 0.3, width * 0.3]),
        Spacer(1, 3 * mm),
        paragraph("Comment on arrive au résultat : un exemple chiffré", st["heading"]),
        table(steps, [width * 0.2, width * 0.4, width * 0.4], numeric_columns=()),
    ]
