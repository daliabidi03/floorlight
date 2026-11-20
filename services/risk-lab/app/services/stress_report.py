"""Rapport PDF d'un stress test (ST-RES-01, EXT-72, ADR-037 D8).

Détaillé et soigné : la synthèse, le pourquoi et le calcul en schéma, le scénario en vraies années
et d'où viennent ses valeurs, chaque banque, ce qu'un superviseur regarde, ce qui explique la
baisse, les indicateurs et leurs seuils, les données et leurs sites officiels, notre modèle face à
l'EBA, les modèles, les hypothèses, les limites et un lexique (EXT-178). Rédigé avec ReportLab,
en polices standard du PDF : du vrai texte, dans l'ordre de lecture.
"""

from collections.abc import Mapping
from datetime import datetime
from io import BytesIO
from typing import Any

from reportlab.lib.pagesizes import A4
from reportlab.platypus import Flowable, SimpleDocTemplate

from app.domain.bank_panel import BASE_YEAR, IndicatorCode, profile_note, projection_years
from app.domain.stress_outcome import DEFAULT_THRESHOLDS, Threshold
from app.services.stress_report_analyses import analyses_section
from app.services.stress_report_insights import (
    explanations_section,
    lexicon_section,
    tested_banks_sources,
    validation_section,
)
from app.services.stress_report_layout import MARGIN, footer, styles
from app.services.stress_report_sections import (
    bank_sections,
    cover,
    data_section,
    indicators_section,
    limits_section,
    models_section,
    purpose_and_chain,
    scenario_section,
    summary,
)

PDF_MEDIA_TYPE = "application/pdf"


def labelled(run: Mapping[str, Any]) -> dict[str, Any]:
    """Le test, chaque banque fictive suivie de son étiquette dans tout le rapport (EXT-181)."""
    banks = []
    for bank in run["banks"]:
        note = profile_note(bank["bank_code"], bank.get("origin", ""))
        name = bank["bank_name"] if note is None else f"{bank['bank_name']} ({note})"
        banks.append({**bank, "bank_name": name})
    return {**run, "banks": banks}


def render_stress_report(
    raw_run: Mapping[str, Any],
    generated_at: datetime,
    thresholds: Mapping[IndicatorCode, Threshold] | None = None,
) -> bytes:
    """Le rapport, prêt à télécharger ; `thresholds` : les seuils en vigueur."""
    chosen = thresholds or DEFAULT_THRESHOLDS
    run = labelled(raw_run)
    # Un résultat enregistré avant le 11/11/2026 n'a pas d'année de départ : c'était fin 2024
    base_year = int(run.get("base_year", BASE_YEAR))
    years = projection_years(run["horizon"], base_year)
    buffer = BytesIO()
    document = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        leftMargin=MARGIN,
        rightMargin=MARGIN,
        topMargin=MARGIN,
        bottomMargin=MARGIN + 4,
        title=f"Stress test : {run['scenario_name']}",
        author="Floorlight",
        subject="Rapport de stress test",
    )
    st = styles()
    width = A4[0] - 2 * MARGIN
    minimum = chosen[IndicatorCode.SOLVENCY_RATIO].red
    story: list[Flowable] = [
        *cover(run, generated_at, years, st),
        *summary(run, base_year, years, minimum, st, width),
        *purpose_and_chain(st, width),
        *scenario_section(run, years, st, width),
        *bank_sections(run, base_year, years, st, width),
        *analyses_section(run, st, width),
        *explanations_section(run, st, width),
        *indicators_section(chosen, st, width),
        *data_section(st, width),
        *tested_banks_sources(run, st, width),
        *validation_section(st, width),
        *models_section(run, st, width),
        *limits_section(st),
        *lexicon_section(st, width),
    ]
    document.build(story, onFirstPage=footer, onLaterPages=footer)
    return buffer.getvalue()
