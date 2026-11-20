"""Les parties du rapport ajoutées par la mission EXT-161 à EXT-180 (EXT-178) : ce qui explique la
baisse (Shapley), d'où viennent les chiffres de chaque banque testée, notre modèle face à l'EBA,
et le lexique des termes avec leur repère d'importance."""

from collections.abc import Mapping
from statistics import median
from typing import Any

from reportlab.lib.units import mm
from reportlab.platypus import Flowable, PageBreak, Paragraph, Spacer

from app.domain.bank_panel import BankType, DataOrigin, indicator_label
from app.domain.eba_banks import CLOSE_GAP_POINTS, comparison_answer, spearman
from app.domain.stress_attribution import explain_bank
from app.domain.stress_guide import IMPORTANCE_REASONS, INDICATOR_GUIDES, TERM_GUIDES, Importance
from app.ml.eba_recalibration import SCHEME_LABELS, recalibration_answer
from app.services.bank_catalogue import load_catalogue
from app.services.eba_catalogue import supervisory_comparisons, supervisory_recalibration
from app.services.errors import NotFoundError
from app.services.scenario_service import bank_of
from app.services.stress_explanation_service import scenario_of, sensitivity_of
from app.services.stress_report_layout import ACCENT, paragraph, table, xml

Styles = Mapping[str, Any]
# Les chocs montrés par banque : les plus lourds, le reste se lit dans l'application
TOP_DRIVERS = 3
IMPORTANCE_WORDS = {
    Importance.CRITICAL: "Critique",
    Importance.IMPORTANT: "Important",
    Importance.INFORMATIVE: "Informatif",
}


def _number(value: float, digits: int = 1) -> str:
    return f"{value:.{digits}f}".replace(".", ",")


def explanations_section(run: Mapping[str, Any], st: Styles, width: float) -> list[Flowable]:
    """6. Ce qui explique la baisse : la part de chaque choc, banque par banque (F-ST-29)."""
    scenario = scenario_of(dict(run))
    sensitivity = sensitivity_of(dict(run))
    rows: list[list[object]] = [["Banque", "Les chocs les plus lourds", "En une phrase"]]
    for item in run["banks"]:
        try:
            bank = bank_of(str(item["bank_code"]))
        except NotFoundError:
            continue
        explanation = explain_bank(bank, scenario, sensitivity)
        shares = [
            f"{xml(share.label)} : {_number(share.share_of_fall, 0)} %"
            for share in explanation.contributions[:TOP_DRIVERS]
            if share.share_of_fall is not None
        ]
        rows.append(
            [
                Paragraph(xml(str(item["bank_name"])), st["cell"]),
                Paragraph("<br/>".join(shares) if shares else "Aucune baisse", st["cell"]),
                Paragraph(xml(explanation.drivers_answer), st["cell"]),
            ]
        )
    return [
        PageBreak(),
        paragraph("6. Ce qui explique la baisse", st["title"]),
        paragraph(
            "La valeur de Shapley donne à chaque choc sa part de la baisse de solvabilité : les "
            "parts font 100 % ensemble.",
            st["body"],
        ),
        Spacer(1, 3 * mm),
        table(rows, [width * 0.24, width * 0.34, width * 0.42], numeric_columns=()),
    ]


def _bank_status(code: str, origin: str) -> str:
    catalogue = load_catalogue()
    if code in catalogue.listed:
        return "Cotée à la Bourse de Tunis"
    bank = catalogue.find(code)
    if bank is not None and bank.currency == "EUR":
        return "Stress test européen 2025"
    return "Banque fictive" if origin == DataOrigin.SYNTHETIC.value else "Groupe publié par la BCT"


def tested_banks_sources(run: Mapping[str, Any], st: Styles, width: float) -> list[Flowable]:
    """Les banques de ce test : ce qu'elles sont, et d'où viennent leurs chiffres (EXT-171)."""
    catalogue = load_catalogue()
    rows: list[list[object]] = [["Banque", "Ce qu'elle est", "D'où viennent ses chiffres"]]
    for item in run["banks"]:
        code = str(item["bank_code"])
        listed = catalogue.listed.get(code)
        bank = catalogue.find(code)
        if listed is not None:
            estimated = [line.label for line in listed.figures if line.origin.value == "ESTIMATED"]
            source = (
                f'<link href="{xml(listed.source.url)}" color="{ACCENT}">'
                f"{xml(listed.source.document)}</link>"
                + (f"<br/>Estimé : {xml(', '.join(estimated))}" if estimated else "")
            )
        elif bank is not None and bank.currency == "EUR":
            source = "Autorité bancaire européenne, exercice de transparence 2025 (fin 2024)"
        elif str(item["origin"]) == DataOrigin.SYNTHETIC.value:
            source = "Aucune : banque fictive, construite sur le profil moyen de son groupe"
        else:
            source = "Banque centrale de Tunisie, rapport annuel sur la supervision bancaire"
        rows.append(
            [
                Paragraph(xml(str(item["bank_name"])), st["cell"]),
                Paragraph(xml(_bank_status(code, str(item["origin"]))), st["cell"]),
                Paragraph(source, st["cell"]),
            ]
        )
    return [
        Spacer(1, 3 * mm),
        paragraph("Les banques de ce test", st["heading"]),
        table(rows, [width * 0.26, width * 0.24, width * 0.50], numeric_columns=()),
    ]


def validation_section(st: Styles, width: float) -> list[Flowable]:
    """9. Notre modèle face à l'EBA : la validation, dite telle quelle (EXT-173, F-ST-31)."""
    comparisons = list(supervisory_comparisons())
    eba = [item.eba_depletion for item in comparisons]
    ours = [item.our_depletion for item in comparisons]
    close = sum(abs(item.gap) <= CLOSE_GAP_POINTS for item in comparisons)
    figures = [
        ["Mesure", "Valeur"],
        ["Banques retrouvées à un point près", f"{close} sur {len(comparisons)}"],
        ["Baisse médiane du CET1, EBA", f"{_number(median(eba)) if eba else '—'} points"],
        [
            "Baisse médiane du CET1, notre chaîne",
            f"{_number(median(ours)) if ours else '—'} points",
        ],
        ["Corrélation des rangs (Spearman)", _number(spearman(eba, ours), 2)],
    ]
    return [
        PageBreak(),
        paragraph("9. Notre modèle face à l'EBA", st["title"]),
        paragraph(comparison_answer(comparisons), st["body"]),
        Spacer(1, 3 * mm),
        table(figures, [width * 0.7, width * 0.3]),
        Spacer(1, 3 * mm),
        paragraph(
            "Chaque banque du stress test européen 2025 est stressée par notre chaîne sous le "
            "scénario adverse de l'ESRB pour son pays, en écart au scénario de base. Les écarts "
            "viennent de notre sensibilité du crédit, estimée sur les banques américaines, de "
            "titres réévalués sans couverture, et de l'absence de risque opérationnel.",
            st["muted"],
        ),
        *_recalibration_flowables(st, width),
    ]


def _recalibration_flowables(st: Styles, width: float) -> list[Flowable]:
    """Le recalage sur les expositions publiées, avant et après, hors échantillon (F-ST-32)."""
    recalibration = supervisory_recalibration()
    rows: list[list[object]] = [
        ["Validation", "Corrélation des rangs", "Écart moyen (points)", "À un point près"]
    ]
    for item in recalibration.schemes:
        rows.append(
            [
                Paragraph(xml(SCHEME_LABELS[item.scheme]), st["cell"]),
                f"{_number(item.before.rank_correlation, 2)} \u2192 "
                f"{_number(item.after.rank_correlation, 2)}",
                f"{_number(item.before.mean_gap)} \u2192 {_number(item.after.mean_gap)}",
                f"{item.before.close_count} \u2192 {item.after.close_count} sur {item.after.count}",
            ]
        )
    return [
        Spacer(1, 4 * mm),
        paragraph("Recalée sur les expositions publiées", st["heading"]),
        paragraph(recalibration_answer(recalibration), st["body"]),
        Spacer(1, 2 * mm),
        table(rows, [width * 0.43, width * 0.19, width * 0.19, width * 0.19]),
        Spacer(1, 2 * mm),
        paragraph(
            "Avant : notre chaîne seule ; après : le recalage, chaque banque jugée par un modèle "
            "ajusté sans elle. Un recalage statistique sur 56 banques européennes : il ne "
            "s'applique pas aux banques tunisiennes.",
            st["muted"],
        ),
    ]


def lexicon_section(st: Styles, width: float) -> list[Flowable]:
    """12. Lexique : chaque terme, sa définition, pourquoi il compte, son repère (EXT-177)."""
    rows: list[list[object]] = [["Terme", "Ce que c'est, et pourquoi il compte", "Repère"]]
    entries = [
        (
            indicator_label(guide.code, BankType.CONVENTIONAL),
            guide.definition,
            guide.why,
            guide.importance,
        )
        for guide in INDICATOR_GUIDES.values()
    ] + [(term.term, term.definition, term.why, term.importance) for term in TERM_GUIDES]
    for name, definition, why, importance in entries:
        rows.append(
            [
                Paragraph(xml(name), st["cell"]),
                Paragraph(f"{xml(definition)}<br/><i>{xml(why)}</i>", st["cell"]),
                Paragraph(IMPORTANCE_WORDS[importance], st["cell"]),
            ]
        )
    reasons = " ".join(
        f"{IMPORTANCE_WORDS[level]} : {IMPORTANCE_REASONS[level]}" for level in Importance
    )
    return [
        PageBreak(),
        paragraph("12. Lexique", st["title"]),
        paragraph(reasons, st["muted"]),
        Spacer(1, 3 * mm),
        table(rows, [width * 0.24, width * 0.6, width * 0.16], numeric_columns=()),
    ]
