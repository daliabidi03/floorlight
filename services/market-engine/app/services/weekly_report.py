"""Rapport hebdomadaire d'un portefeuille (EXT-12, ADR-040 D5).

Ce service rédige, il ne calcule pas : chaque chiffre vient de core-api. Chaque section a sa phrase
en français simple, les données simulées ou de démonstration sont étiquetées en tête. Les titres
forment le plan du document, pour lire et naviguer sans la vue.
"""

from decimal import Decimal
from io import BytesIO
from typing import Any

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import Flowable, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from app.domain.decimals import without_trailing_zeros
from app.schemas.weekly_report import (
    WeeklyAlertBody,
    WeeklyOrdersBody,
    WeeklyPositionBody,
    WeeklyReportBody,
    WeeklyRiskBody,
    WeeklySummaryBody,
)
from app.services.report_pdf import (
    BORDER_COLOR,
    CELL_PADDING,
    MARGIN,
    NO_VALUE,
    SURFACE_COLOR,
    decimal_text,
    footer_writer,
    money,
    pdf_text,
    percent,
    rate,
    report_styles,
    xml,
)

DISCLAIMER = "Argent virtuel · aucun conseil en investissement."
FOOTER = "Floorlight · argent virtuel, aucun conseil en investissement"
HEADING_STYLE = "heading"
MODE_LABELS = {
    "SIMULATED": "Simulé",
    "HISTORICAL_REPLAY": "Rejeu historique",
    "REAL_DELAYED": "Réel différé",
}
QUANTITY_DECIMALS = 4
# Une paire de devises se lit à cinq décimales
PRICE_DECIMALS = 5
Styles = dict[str, ParagraphStyle]


class OutlinedDocument(SimpleDocTemplate):
    """Chaque titre de section entre dans le plan du PDF."""

    def afterFlowable(self, flowable: Flowable) -> None:  # noqa: N802 (nom imposé par ReportLab)
        if isinstance(flowable, Paragraph) and flowable.style.name == HEADING_STYLE:
            key = f"section-{self.page}-{id(flowable)}"
            self.canv.bookmarkPage(key)
            self.canv.addOutlineEntry(flowable.getPlainText(), key)


def render_weekly_report(report: WeeklyReportBody) -> bytes:
    """Le rapport, prêt à télécharger (`application/pdf`)."""
    buffer = BytesIO()
    title = pdf_text(f"Rapport hebdomadaire : {report.portfolio_name}")
    document = OutlinedDocument(
        buffer,
        pagesize=A4,
        leftMargin=MARGIN,
        rightMargin=MARGIN,
        topMargin=MARGIN,
        bottomMargin=MARGIN,
        title=title,
        author="Floorlight",
        subject=f"Semaine du {report.first_day:%d/%m/%Y} au {report.last_day:%d/%m/%Y}",
        lang="fr-FR",
    )
    styles = report_styles()
    width = A4[0] - 2 * MARGIN
    currency = report.reference_currency
    story: list[Flowable] = [
        Paragraph(xml(title), styles["title"]),
        Paragraph(
            f"Semaine du {report.first_day:%d/%m/%Y} au {report.last_day:%d/%m/%Y} · "
            f"produit le {report.generated_at:%d/%m/%Y à %H:%M} UTC",
            styles["muted"],
        ),
        Spacer(1, 4 * mm),
        Paragraph(f"<b>{xml(DISCLAIMER)}</b> {xml(data_labels(report))}", styles["notice"]),
        Spacer(1, 4 * mm),
        *_value(report.summary, currency, styles),
        *_performance(report.summary, styles),
        *_positions(report.positions, report.position_count, currency, styles, width),
        *_orders(report.orders, styles, width),
        *_risk(report.risk, currency, styles),
        *_alerts(report.risk.alerts, styles),
    ]
    footer = footer_writer(FOOTER)
    document.build(story, onFirstPage=footer, onLaterPages=footer)
    return buffer.getvalue()


def data_labels(report: WeeklyReportBody) -> str:
    """D'où viennent les chiffres : rien de simulé ne passe pour réel (règles d'or 6 et 19)."""
    mode = MODE_LABELS.get(report.market_mode, report.market_mode)
    labels = [f"Données du mode {mode}."]
    if report.has_synthetic_history:
        labels.append("Une partie de l'historique est synthétique.")
    if report.is_demo_account:
        labels.append("Compte de démonstration.")
    return " ".join(labels)


def _section(title: str, explanation: str, styles: Styles) -> list[Flowable]:
    return [
        Paragraph(xml(title), styles[HEADING_STYLE]),
        Paragraph(xml(explanation), styles["muted"]),
    ]


def _value(summary: WeeklySummaryBody, currency: str, styles: Styles) -> list[Flowable]:
    total = money(Decimal(summary.total_value), currency)
    estimated = "" if summary.is_valuation_complete else " (estimée : un cours ou un taux manque)"
    return [
        *_section(
            "Valeur du portefeuille",
            "Vos liquidités, plus vos positions au dernier cours connu, au moment du rapport.",
            styles,
        ),
        Paragraph(
            f"Valeur : <b>{xml(total)}</b>{estimated}. "
            f"Liquidités : {xml(money(Decimal(summary.cash), currency))}. "
            f"Frais payés dans la semaine : {xml(money(Decimal(summary.fees_paid), currency))}.",
            styles["body"],
        ),
    ]


def _performance(summary: WeeklySummaryBody, styles: Styles) -> list[Flowable]:
    if summary.week_return is None:
        sentence = "Pas de rendement cette semaine : le portefeuille n'avait pas encore de valeur."
    else:
        sentence = f"Votre portefeuille a fait <b>{percent(summary.week_return)}</b>"
        if summary.benchmark_return is None:
            sentence += "."
        else:
            sentence += (
                f", contre {percent(summary.benchmark_return)} pour {xml(summary.benchmark_name)}."
            )
    return [
        *_section(
            "Performance de la semaine",
            "La valeur à la dernière séance de la semaine, comparée à celle de la séance d'avant "
            "la semaine.",
            styles,
        ),
        Paragraph(sentence, styles["body"]),
    ]


def _positions(
    positions: list[WeeklyPositionBody], total: int, currency: str, styles: Styles, width: float
) -> list[Flowable]:
    section = _section(
        "Positions",
        "Ce que vous détenez au moment du rapport, de la plus grosse à la plus petite.",
        styles,
    )
    if not positions:
        return [*section, Paragraph("Aucune position ouverte.", styles["body"])]
    rows = [
        [
            item.symbol,
            _number(item.quantity, QUANTITY_DECIMALS),
            _optional_money(item.market_value, currency),
            _signed_money(item.unrealized_pnl, currency),
        ]
        for item in positions
    ]
    table = _table(
        ["Instrument", "Quantité", "Valeur", "P&L latent"], rows, styles, width, numeric_from=1
    )
    more = total - len(positions)
    tail = (
        [] if more <= 0 else [Paragraph(f"Et {_counted(more, 'autre position')}.", styles["muted"])]
    )
    return [*section, table, *tail]


def _orders(orders: WeeklyOrdersBody, styles: Styles, width: float) -> list[Flowable]:
    section = _section(
        "Ordres de la semaine",
        "Les ordres exécutés pendant la semaine. Un ordre automatique vient d'une protection de "
        "votre position.",
        styles,
    )
    if orders.executed_count == 0:
        return [*section, Paragraph("Aucun ordre exécuté cette semaine.", styles["body"])]
    summary = Paragraph(
        f"{_counted(orders.executed_count, 'exécution')} : "
        f"{_counted(orders.buy_count, 'achat')}, {_counted(orders.sell_count, 'vente')}, "
        f"{_counted(orders.automatic_count, 'ordre automatique')}.",
        styles["body"],
    )
    rows = [
        [
            f"{item.executed_at:%d/%m %H:%M}",
            item.symbol,
            "Achat" if item.is_buy else "Vente",
            _number(item.quantity, QUANTITY_DECIMALS),
            f"{_number(item.price, PRICE_DECIMALS)} {item.currency}",
        ]
        for item in orders.rows
    ]
    table = _table(
        ["Date (UTC)", "Instrument", "Sens", "Quantité", "Prix"],
        rows,
        styles,
        width,
        numeric_from=3,
    )
    more = orders.executed_count - len(orders.rows)
    tail = (
        []
        if more <= 0
        else [Paragraph(f"Et {_counted(more, 'autre exécution')}.", styles["muted"])]
    )
    return [*section, summary, Spacer(1, 2 * mm), table, *tail]


def _risk(risk: WeeklyRiskBody, currency: str, styles: Styles) -> list[Flowable]:
    section = _section(
        "Risque",
        "La VaR à 95 % à 1 jour est la perte qu'une journée ne devrait dépasser qu'une fois sur "
        "vingt, d'après l'historique.",
        styles,
    )
    if risk.status == "NO_POSITION":
        return [
            *section,
            Paragraph("Aucune position, donc aucun risque à mesurer.", styles["body"]),
        ]
    if risk.status != "COMPLETE" or risk.historical_var is None:
        return [
            *section,
            Paragraph("Historique trop court pour mesurer le risque.", styles["body"]),
        ]
    var_amount = money(Decimal(str(risk.historical_var)), currency)
    parts = [f"VaR 95 % à 1 jour : <b>{xml(var_amount)}</b>."]
    if risk.annualized_volatility is not None:
        parts.append(f"Volatilité annualisée : {rate(risk.annualized_volatility)}.")
    if risk.max_drawdown is not None:
        parts.append(f"Pire baisse sur un an : {rate(risk.max_drawdown)}.")
    return [*section, Paragraph(" ".join(parts), styles["body"])]


def _alerts(alerts: list[WeeklyAlertBody], styles: Styles) -> list[Flowable]:
    section = _section(
        "Alertes",
        "Une alerte dit qu'une limite de risque de votre portefeuille a été dépassée.",
        styles,
    )
    if not alerts:
        return [*section, Paragraph("Aucune alerte cette semaine.", styles["body"])]
    lines = [
        Paragraph(
            f"{item.opened_at:%d/%m/%Y} : {xml(item.message)}"
            f"{' Toujours ouverte.' if item.is_still_open else ' Refermée.'}",
            styles["body"],
        )
        for item in alerts
    ]
    return [*section, *lines]


def _table(
    header: list[str],
    rows: list[list[str]],
    styles: Styles,
    width: float,
    numeric_from: int,
) -> Table:
    cells: list[list[Any]] = [
        _row([f"<b>{xml(text)}</b>" for text in header], styles, numeric_from),
        *[_row([xml(text) for text in row], styles, numeric_from) for row in rows],
    ]
    table = Table(cells, colWidths=[width / len(header)] * len(header), repeatRows=1)
    table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor(SURFACE_COLOR)),
                ("LINEBELOW", (0, 0), (-1, -1), 0.25, colors.HexColor(BORDER_COLOR)),
                ("TOPPADDING", (0, 0), (-1, -1), CELL_PADDING),
                ("BOTTOMPADDING", (0, 0), (-1, -1), CELL_PADDING),
            ]
        )
    )
    return table


def _row(texts: list[str], styles: Styles, numeric_from: int) -> list[Paragraph]:
    """Les nombres s'alignent à droite, pour se comparer d'une ligne à l'autre."""
    return [
        Paragraph(text, styles["number" if index >= numeric_from else "cell"])
        for index, text in enumerate(texts)
    ]


def _counted(count: int, noun: str) -> str:
    """« 1 vente », « 2 ventes », « 0 vente » : l'accord suit le nombre."""
    words = noun.split()
    return f"{count} " + " ".join(f"{word}s" if count > 1 else word for word in words)


def _signed_money(value: str | None, currency: str) -> str:
    if value is None:
        return NO_VALUE
    amount = Decimal(value)
    return f"{'+' if amount > 0 else ''}{money(amount, currency)}"


def _number(value: str, digits: int) -> str:
    """Sans zéros inutiles : 10 titres plutôt que 10,0000."""
    exact = without_trailing_zeros(Decimal(value))
    decimals = max(0, -int(exact.as_tuple().exponent))
    return decimal_text(exact, min(decimals, digits))


def _optional_money(value: str | None, currency: str) -> str:
    return NO_VALUE if value is None else money(Decimal(value), currency)
