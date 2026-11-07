"""Ce que les rapports PDF partagent : mise en page, styles, nombres à la française.

Rédigés avec ReportLab (licence BSD) : du vrai texte, dans l'ordre de lecture. Polices standard du
PDF (Helvetica) : l'espace fine insécable de fr-FR y est remplacée par l'espace insécable, qu'elles
savent écrire.
"""

from collections.abc import Callable
from decimal import ROUND_HALF_UP, Decimal
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.enums import TA_RIGHT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.pdfgen.canvas import Canvas
from reportlab.platypus.doctemplate import BaseDocTemplate

from app.domain.backtest.description import THOUSANDS_SEPARATOR

NO_BREAK_SPACE = chr(0x00A0)
NO_VALUE = "—"
FONT = "Helvetica"
CELL_PADDING = 4
PERCENT = 100
MARGIN = 18 * mm
BORDER_COLOR = "#E3DED3"
SURFACE_COLOR = "#F0ECE3"
MUTED_COLOR = "#5B6474"


def report_styles() -> dict[str, ParagraphStyle]:
    base = getSampleStyleSheet()
    body = ParagraphStyle("body", parent=base["BodyText"], fontName=FONT, fontSize=9.5)
    return {
        "title": ParagraphStyle("title", parent=base["Title"], fontSize=17, alignment=0),
        "heading": ParagraphStyle(
            "heading", parent=base["Heading2"], fontSize=12, spaceBefore=8, spaceAfter=4
        ),
        "body": body,
        "muted": ParagraphStyle("muted", parent=body, textColor=colors.HexColor(MUTED_COLOR)),
        "notice": ParagraphStyle(
            "notice",
            parent=body,
            backColor=colors.HexColor(SURFACE_COLOR),
            borderPadding=6,
            leading=13,
        ),
        # Six colonnes au plus : « Achat-conservation » se coupe à son trait d'union
        "cell": ParagraphStyle(
            "cell", parent=body, fontSize=8.5, leading=10.5, embeddedHyphenation=1
        ),
        "number": ParagraphStyle(
            "number", parent=body, fontSize=8.5, leading=10.5, alignment=TA_RIGHT
        ),
    }


def footer_writer(text: str) -> Callable[[Canvas, BaseDocTemplate], None]:
    def write(canvas: Canvas, _document: BaseDocTemplate) -> None:
        canvas.setFont(FONT, 7.5)
        canvas.drawRightString(A4[0] - MARGIN, 10 * mm, f"{text} · page {canvas.getPageNumber()}")

    return write


def money(value: Decimal, currency: str) -> str:
    return f"{decimal_text(value, 2)} {currency}"


def percent(ratio: float, is_signed: bool = True) -> str:
    """+12,3 % ; « + » seulement au-dessus de zéro une fois arrondi."""
    value = rounded(Decimal(str(ratio * PERCENT)), 1)
    sign = "+" if is_signed and value > 0 else ""
    return f"{sign}{decimal_text(value, 1)}{NO_BREAK_SPACE}%"


def rate(ratio: float) -> str:
    return percent(ratio, is_signed=False)


def rounded(value: Decimal, digits: int) -> Decimal:
    """Arrondi de l'écran (Intl : au plus proche, la moitié loin de zéro), jamais « -0 »."""
    result = value.quantize(Decimal(1).scaleb(-digits), rounding=ROUND_HALF_UP)
    return abs(result) if result.is_zero() else result


def decimal_text(value: Decimal, digits: int) -> str:
    """fr-FR : 1 234,56 (espace insécable, que les polices du PDF savent écrire)."""
    text = f"{rounded(value, digits):,.{digits}f}"
    return text.replace(",", NO_BREAK_SPACE).replace(".", ",")


def pdf_text(text: str) -> str:
    return text.replace(THOUSANDS_SEPARATOR, NO_BREAK_SPACE)


def xml(text: str) -> str:
    """Un texte saisi (nom d'une stratégie construite) n'est jamais lu comme une balise."""
    return escape(pdf_text(text))
