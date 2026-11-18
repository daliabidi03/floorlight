"""La mise en page du rapport de stress test (ST-RES-01, EXT-72) : styles, nombres, tableaux.

Polices standard du PDF (Helvetica) : du vrai texte, dans l'ordre de lecture, sans fichier de
police à embarquer. Elles couvrent les accents français ; les nombres s'écrivent en fr-FR.
"""

from collections.abc import Sequence
from typing import Any
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.pdfgen.canvas import Canvas
from reportlab.platypus import Paragraph, Table, TableStyle
from reportlab.platypus.doctemplate import BaseDocTemplate

FONT = "Helvetica"
BOLD = f"{FONT}-Bold"
MARGIN = 18 * mm
CELL_PADDING = 4
PERCENT = 100
INK = "#1B1A2A"
MUTED = "#5B6474"
BORDER = "#E3DED3"
SURFACE = "#F3F0FA"
ACCENT = "#5B3DF5"
NO_BREAK_SPACE = chr(0x00A0)
NARROW_NO_BREAK_SPACE = chr(0x202F)
# Les zones en clair dans les tableaux : la couleur aide, le mot dit tout (jamais la couleur seule)
ZONE_LABELS = {"GREEN": "Verte", "ORANGE": "Orange", "RED": "Rouge"}
ZONE_TINTS = {"GREEN": "#E3F4EA", "ORANGE": "#FCEFD9", "RED": "#FBE1E1"}
FOOTER = "Floorlight · simulation éducative, pas un jugement sur une banque réelle"


def rate(value: float, digits: int = 1) -> str:
    """« 13,4 % » ; « -2,1 % » pour une baisse."""
    return f"{value * PERCENT:.{digits}f}{NO_BREAK_SPACE}%".replace(".", ",")


def amount(value: float, currency: str = "TND") -> str:
    """Millions dans la devise de la banque : « 1 250 MDT », « 1 250 M EUR » (EXT-172)."""
    unit = f"M{NO_BREAK_SPACE}EUR" if currency == "EUR" else "MDT"
    return f"{value:,.0f}{NO_BREAK_SPACE}{unit}".replace(",", NO_BREAK_SPACE)


def signed(value: float) -> str:
    """Un écart de scénario avec son signe, une décimale au plus : « +3 », « -2,6 », « 0 »."""
    rounded = round(value, 1)
    text = f"{rounded:.0f}" if rounded == int(rounded) else f"{rounded:.1f}"
    return f"{'+' if rounded > 0 else ''}{text}".replace(".", ",")


def xml(text: str) -> str:
    """Un texte sûr pour un paragraphe ReportLab."""
    return escape(text.replace(NARROW_NO_BREAK_SPACE, NO_BREAK_SPACE))


def _style(
    name: str,
    font: str,
    size: float,
    leading: float,
    color: str = INK,
    space_before: float = 0,
    space_after: float = 0,
) -> ParagraphStyle:
    return ParagraphStyle(
        name,
        parent=getSampleStyleSheet()["BodyText"],
        fontName=font,
        fontSize=size,
        leading=leading,
        textColor=colors.HexColor(color),
        spaceBefore=space_before,
        spaceAfter=space_after,
    )


def styles() -> dict[str, ParagraphStyle]:
    return {
        "cover": _style("cover", BOLD, 24, 29, space_after=6),
        "title": _style("title", BOLD, 16, 20, space_before=4, space_after=6),
        "heading": _style("heading", BOLD, 12, 16, space_before=10),
        "question": _style("question", BOLD, 9.5, 13, space_before=5),
        "body": _style("body", FONT, 9.5, 13.5),
        "muted": _style("muted", FONT, 8.5, 12, color=MUTED),
        "cell": _style("cell", FONT, 8.5, 11),
        "header": _style("header", BOLD, 8.5, 10.5),
    }


def table(
    rows: Sequence[Sequence[object]],
    widths: Sequence[float],
    zones: dict[tuple[int, int], str] | None = None,
    numeric_columns: Sequence[int] | None = None,
) -> Table:
    """Un tableau sobre ; `zones` teinte une case (colonne, ligne) selon sa zone. Les colonnes de
    nombres sont alignées à droite : toutes sauf la première par défaut, aucune avec `()`."""
    built = Table([list(row) for row in rows], colWidths=list(widths), repeatRows=1)
    # Les commandes de ReportLab sont des tuples de forme variable : typées au plus simple
    commands: list[Any] = [
        ("FONT", (0, 0), (-1, 0), BOLD, 8.5),
        ("FONT", (0, 1), (-1, -1), FONT, 8.5),
        ("TEXTCOLOR", (0, 0), (-1, -1), colors.HexColor(INK)),
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor(SURFACE)),
        ("LINEBELOW", (0, 0), (-1, -1), 0.5, colors.HexColor(BORDER)),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("TOPPADDING", (0, 0), (-1, -1), CELL_PADDING),
        ("BOTTOMPADDING", (0, 0), (-1, -1), CELL_PADDING),
    ]
    numbers = range(1, len(widths)) if numeric_columns is None else numeric_columns
    commands.extend(("ALIGN", (column, 0), (column, -1), "RIGHT") for column in numbers)
    for (column, row), zone in (zones or {}).items():
        commands.append(
            ("BACKGROUND", (column, row), (column, row), colors.HexColor(ZONE_TINTS[zone]))
        )
    built.setStyle(TableStyle(commands))
    return built


def paragraph(text: str, style: ParagraphStyle) -> Paragraph:
    return Paragraph(xml(text), style)


def footer(canvas: Canvas, document: BaseDocTemplate) -> None:
    """Le bas de chaque page : l'avertissement et le numéro de page."""
    canvas.saveState()
    canvas.setFont(FONT, 7.5)
    canvas.setFillColor(colors.HexColor(MUTED))
    canvas.drawString(MARGIN, 10 * mm, FOOTER)
    canvas.drawRightString(document.pagesize[0] - MARGIN, 10 * mm, f"Page {document.page}")
    canvas.restoreState()
