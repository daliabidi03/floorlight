"""Rapport PDF d'un stress test (ST-RES-01, ADR-037 D8) : le scénario, chaque banque, la méthode.

Rédigé avec ReportLab, en polices standard du PDF : du vrai texte, dans l'ordre de lecture.
"""

from collections.abc import Mapping, Sequence
from datetime import datetime
from io import BytesIO
from typing import Any
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import (
    Flowable,
    KeepTogether,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

from app.domain.bank_panel import BASE_YEAR, projection_years
from app.schemas.stress_tests import METHOD
from app.services.bank_catalogue import SOURCE_NAME

PDF_MEDIA_TYPE = "application/pdf"
MARGIN = 18 * mm
FONT = "Helvetica"
CELL_PADDING = 4
PERCENT = 100
BORDER_COLOR = "#E3DED3"
SURFACE_COLOR = "#F0ECE3"
MUTED_COLOR = "#5B6474"
NO_BREAK_SPACE = chr(0x00A0)
NARROW_NO_BREAK_SPACE = chr(0x202F)
ZONE_LABELS = {"GREEN": "Verte", "ORANGE": "Orange", "RED": "Rouge"}
ORIGIN_LABELS = {
    "REPORTED": "Comptes publiés par la BCT",
    "COMPUTED": "Calculé d'après la BCT",
    "SYNTHETIC": "Banque fictive",
}
DISCLAIMER = (
    "Simulation éducative : une projection à bilan statique, pas une prévision ni un jugement "
    "sur une banque réelle."
)


def _rate(value: float) -> str:
    return f"{value * PERCENT:.1f}{NO_BREAK_SPACE}%".replace(".", ",")


def _amount(value: float) -> str:
    return f"{value:,.0f}{NO_BREAK_SPACE}MDT".replace(",", NO_BREAK_SPACE)


def _xml(text: str) -> str:
    return escape(text.replace(NARROW_NO_BREAK_SPACE, NO_BREAK_SPACE))


def _styles() -> dict[str, ParagraphStyle]:
    base = getSampleStyleSheet()["BodyText"]
    return {
        "title": ParagraphStyle(
            "title", parent=base, fontName=f"{FONT}-Bold", fontSize=18, leading=22
        ),
        "heading": ParagraphStyle(
            "heading", parent=base, fontName=f"{FONT}-Bold", fontSize=12, leading=16, spaceBefore=8
        ),
        "body": ParagraphStyle("body", parent=base, fontName=FONT, fontSize=9.5, leading=13),
        "muted": ParagraphStyle(
            "muted",
            parent=base,
            fontName=FONT,
            fontSize=8.5,
            leading=12,
            textColor=colors.HexColor(MUTED_COLOR),
        ),
    }


def _table(rows: list[list[str]], widths: Sequence[float]) -> Table:
    table = Table(rows, colWidths=list(widths), repeatRows=1)
    table.setStyle(
        TableStyle(
            [
                ("FONT", (0, 0), (-1, 0), f"{FONT}-Bold", 8.5),
                ("FONT", (0, 1), (-1, -1), FONT, 8.5),
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor(SURFACE_COLOR)),
                ("LINEBELOW", (0, 0), (-1, -1), 0.5, colors.HexColor(BORDER_COLOR)),
                ("ALIGN", (1, 0), (-1, -1), "RIGHT"),
                ("TOPPADDING", (0, 0), (-1, -1), CELL_PADDING),
                ("BOTTOMPADDING", (0, 0), (-1, -1), CELL_PADDING),
            ]
        )
    )
    return table


def _absorbed_sentence(bank: Mapping[str, Any]) -> str:
    absorbed = bank["absorbed_by_depositors"]
    if absorbed <= 0:
        return ""
    return f" Les titulaires de dépôts participatifs absorbent {_amount(absorbed)}."


def _bank_section(
    bank: Mapping[str, Any],
    horizon: int,
    base_year: int,
    width: float,
    styles: dict[str, ParagraphStyle],
) -> Flowable:
    # Les vraies années (EXT-70) : les bilans de départ, puis chaque année du scénario
    years = [str(year) for year in projection_years(horizon, base_year)]
    rows = [["Indicateur", str(base_year), *years, "Zone finale"]]
    for line in bank["indicators"]:
        values = [_rate(value) for value in line["values"]]
        rows.append([line["label"], _rate(line["start"]), *values, ZONE_LABELS[line["zones"][-1]]])
    first = width * 0.36
    others = (width - first) / (horizon + 2)
    breach = bank["years_before_breach"]
    verdict = (
        f"La solvabilité passe sous le minimum en {base_year + breach}."
        if breach is not None
        else "La solvabilité reste au-dessus du minimum."
    )
    return KeepTogether(
        [
            Paragraph(_xml(bank["bank_name"]), styles["heading"]),
            Paragraph(_xml(ORIGIN_LABELS[bank["origin"]]), styles["muted"]),
            Paragraph(
                f"{_xml(verdict)} Résilience de {bank['resilience_score']:.0f} sur 100. "
                f"Pertes de crédit : {_amount(bank['credit_losses'])} ; de marché : "
                f"{_amount(bank['market_losses'])} ; baisse de revenus : "
                f"{_amount(bank['revenue_losses'])}. Besoin en capital : "
                f"{_amount(bank['capital_need'])}.{_absorbed_sentence(bank)}",
                styles["body"],
            ),
            Spacer(1, 2 * mm),
            _table(rows, [first, *([others] * (horizon + 2))]),
        ]
    )


def render_stress_report(run: Mapping[str, Any], generated_at: datetime) -> bytes:
    """Le rapport, prêt à télécharger."""
    buffer = BytesIO()
    document = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        leftMargin=MARGIN,
        rightMargin=MARGIN,
        topMargin=MARGIN,
        bottomMargin=MARGIN,
        title=run["scenario_name"],
        author="Floorlight",
        subject="Rapport de stress test",
    )
    styles = _styles()
    width = A4[0] - 2 * MARGIN
    story: list[Flowable] = [
        Paragraph(_xml(f"Stress test : {run['scenario_name']}"), styles["title"]),
        Paragraph(
            f"Floorlight, rapport généré le {generated_at:%d/%m/%Y à %H:%M} UTC", styles["muted"]
        ),
        Spacer(1, 3 * mm),
        Paragraph(f"<b>{_xml(DISCLAIMER)}</b>", styles["body"]),
        Spacer(1, 3 * mm),
        Paragraph(_xml(run["scenario_description"]), styles["body"]),
    ]
    # Un résultat enregistré avant le 11/11/2026 n'a pas d'année de départ : c'était fin 2024
    base_year = int(run.get("base_year", BASE_YEAR))
    story.extend(
        _bank_section(bank, run["horizon"], base_year, width, styles) for bank in run["banks"]
    )
    story.extend(
        [
            Paragraph("Méthode", styles["heading"]),
            Paragraph(_xml(METHOD), styles["body"]),
            Paragraph(
                _xml(
                    f"Sources : {SOURCE_NAME} ; FDIC BankFind Suite ; Banque mondiale, WDI ; "
                    "Réserve fédérale, H.15."
                ),
                styles["muted"],
            ),
        ]
    )
    document.build(story)
    return buffer.getvalue()
