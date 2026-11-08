"""Rapport PDF d'un backtest (UI-09, ADR-021 D10) : ce qui a été testé et comment, les courbes de
valeur, les mesures côte à côte et les règles de chaque stratégie en français, comme à l'écran.

Du vrai texte, dans l'ordre de lecture, avec les métadonnées du document (titre, auteur, sujet).
"""

from collections.abc import Callable, Sequence
from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal
from enum import StrEnum
from io import BytesIO

from reportlab.graphics.charts.lineplots import LinePlot
from reportlab.graphics.shapes import Drawing, Line, String
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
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

from app.domain.backtest.description import describe_rules
from app.domain.backtest.engine import EquityPoint
from app.domain.backtest.explanation import explain_backtest
from app.domain.backtest.metrics import RISK_FREE_RATE, BacktestMetrics
from app.services.backtest_repository import StoredBacktest, StoredStrategy
from app.services.data_source_repository import DataSource
from app.services.report_pdf import (
    BORDER_COLOR,
    CELL_PADDING,
    FONT,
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
    rounded,
    xml,
)

CHART_HEIGHT = 70 * mm
LEGEND_ROW_HEIGHT = 6 * mm
DATE_LABELS = 6
# Couleurs et tirets des courbes : ceux de l'écran (tokens.css, thème clair ; docs/02 §3)
SERIES_COLORS = ["#56B4E9", "#E69F00", "#009E73", "#CC79A7", "#0072B2", "#D55E00"]
SERIES_DASHES: list[list[float] | None] = [None, [7, 4], [2, 3], [9, 3, 2, 3], [1, 4], [12, 4]]
DISCLAIMER = (
    "Simulation éducative sur l'historique : un résultat passé ne promet rien pour l'avenir. "
    "Aucun conseil en investissement."
)
FOOTER = "Floorlight · simulation éducative, pas un conseil en investissement"


def render_backtest_report(
    backtest: StoredBacktest, sources: Sequence[DataSource], generated_at: datetime
) -> bytes:
    """Le rapport, prêt à télécharger (`application/pdf`)."""
    buffer = BytesIO()
    document = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        leftMargin=MARGIN,
        rightMargin=MARGIN,
        topMargin=MARGIN,
        bottomMargin=MARGIN,
        title=pdf_text(backtest.name),
        author="Floorlight",
        subject="Rapport de backtest",
    )
    styles = report_styles()
    width = A4[0] - 2 * MARGIN
    story: list[Flowable] = [
        Paragraph(xml(backtest.name), styles["title"]),
        Paragraph(
            f"Floorlight · rapport de backtest · généré le {generated_at:%d/%m/%Y à %H:%M} UTC",
            styles["muted"],
        ),
        Spacer(1, 4 * mm),
        Paragraph(f"<b>{xml(DISCLAIMER)}</b>", styles["notice"]),
        Spacer(1, 4 * mm),
        *_tested(backtest, sources, styles),
        *_method(backtest, styles),
        # Un titre reste avec son graphique ou son tableau, qui ne se coupe pas entre deux pages
        KeepTogether(
            [
                Paragraph("Valeur de chaque stratégie", styles["heading"]),
                Paragraph(
                    f"En {backtest.currency}, à la clôture de chaque séance, frais compris.",
                    styles["muted"],
                ),
                _curves(backtest.strategies, width),
            ]
        ),
        KeepTogether(
            [
                Paragraph("Mesures de chaque stratégie", styles["heading"]),
                _measures_table(backtest, styles, width),
                Paragraph(
                    "La meilleure valeur de chaque ligne est en gras. Sharpe calculé avec un taux "
                    f"sans risque de {percent(RISK_FREE_RATE, is_signed=False)}.",
                    styles["muted"],
                ),
            ]
        ),
        Paragraph("Pourquoi ce résultat", styles["heading"]),
        Paragraph(
            "Chaque phrase est calculée à partir des résultats ci-dessus (EXT-34).",
            styles["muted"],
        ),
        *_explanations(backtest, styles),
        Paragraph("Règles de chaque stratégie", styles["heading"]),
        *[_rules(strategy, styles) for strategy in backtest.strategies],
    ]
    footer = footer_writer(FOOTER)
    document.build(story, onFirstPage=footer, onLaterPages=footer)
    return buffer.getvalue()


def _tested(
    backtest: StoredBacktest, sources: Sequence[DataSource], styles: dict[str, ParagraphStyle]
) -> list[Flowable]:
    history = "synthétique (étiqueté)" if backtest.is_synthetic else "réel"
    return [
        Paragraph("Ce qui a été testé", styles["heading"]),
        Paragraph(
            f"Instrument : <b>{xml(backtest.symbol)}</b> · période du "
            f"{backtest.first_day:%d/%m/%Y} au {backtest.last_day:%d/%m/%Y} · capital de départ "
            f"{money(backtest.initial_capital, backtest.currency)} · historique {history}.",
            styles["body"],
        ),
        Paragraph(f"Sources : {xml(_cited(sources))}", styles["muted"]),
    ]


def _cited(sources: Sequence[DataSource]) -> str:
    """Nom, licence et date de récupération de chaque source (règle d'or 6)."""
    if not sources:
        return NO_VALUE
    return " · ".join(
        f"{source.name} — {source.licence}"
        + ("" if source.retrieved_at is None else f", récupéré le {source.retrieved_at:%d/%m/%Y}")
        for source in sources
    )


def _method(backtest: StoredBacktest, styles: dict[str, ParagraphStyle]) -> list[Flowable]:
    return [
        Paragraph("Méthode", styles["heading"]),
        Paragraph(
            "Sans biais d'anticipation : chaque jour, la stratégie décide à la clôture avec les "
            "seuls cours connus, et son ordre passe le lendemain à l'ouverture, avec la fourchette "
            "et les frais du trading manuel (modèle d'exécution "
            f"{xml(backtest.execution_model_version)}, paramètres version "
            f"{backtest.execution_parameters_version}). Position longue, tout le capital investi "
            "en lots entiers.",
            styles["body"],
        ),
    ]


def _curves(strategies: Sequence[StoredStrategy], width: float) -> Drawing:
    """Les courbes de valeur, avec une légende : même couleur et mêmes tirets qu'à l'écran."""
    legend_height = LEGEND_ROW_HEIGHT * ((len(strategies) + 1) // 2)
    drawing = Drawing(width, CHART_HEIGHT + legend_height)
    plot = LinePlot()
    # Le tracé se place en points entiers
    plot.x, plot.y = round(16 * mm), round(legend_height + 8 * mm)
    plot.width, plot.height = round(width - 20 * mm), round(CHART_HEIGHT - 12 * mm)
    plot.data = [
        [(index, float(point.value)) for index, point in enumerate(strategy.equity)]
        for strategy in strategies
    ]
    for rank in range(len(strategies)):
        line = plot.lines[rank]
        line.strokeColor = _series_color(rank)
        line.strokeWidth = 1.2
        line.strokeDashArray = _series_dash(rank)
    days = strategies[0].equity if strategies else ()
    step = max(1, len(days) // DATE_LABELS)
    plot.xValueAxis.valueSteps = list(range(0, len(days), step))
    plot.xValueAxis.labelTextFormat = _day_label(days)
    plot.xValueAxis.labels.fontName = FONT
    plot.xValueAxis.labels.fontSize = 7
    plot.yValueAxis.labelTextFormat = _axis_amount
    plot.yValueAxis.labels.fontName = FONT
    plot.yValueAxis.labels.fontSize = 7
    plot.yValueAxis.visibleGrid = True
    plot.yValueAxis.gridStrokeColor = colors.HexColor(BORDER_COLOR)
    drawing.add(plot)
    for rank, strategy in enumerate(strategies):
        x = (rank % 2) * width / 2
        y = legend_height - (rank // 2 + 1) * LEGEND_ROW_HEIGHT + 2 * mm
        swatch = Line(x, y + 1 * mm, x + 8 * mm, y + 1 * mm)
        swatch.strokeColor = _series_color(rank)
        swatch.strokeWidth = 1.5
        dash = _series_dash(rank)
        if dash is not None:
            swatch.strokeDashArray = dash
        drawing.add(swatch)
        drawing.add(String(x + 10 * mm, y, pdf_text(strategy.name), fontName=FONT, fontSize=8))
    return drawing


def _series_color(rank: int) -> colors.Color:
    return colors.HexColor(SERIES_COLORS[rank % len(SERIES_COLORS)])


def _series_dash(rank: int) -> list[float] | None:
    return SERIES_DASHES[rank % len(SERIES_DASHES)]


def _day_label(days: Sequence[EquityPoint]) -> Callable[[float], str]:
    def label(position: float) -> str:
        index = int(position)
        return f"{days[index].day:%m/%Y}" if 0 <= index < len(days) else ""

    return label


def _axis_amount(value: float) -> str:
    return decimal_text(Decimal(round(value)), 0)


class Better(StrEnum):
    """Le sens où une mesure est meilleure ; aucun pour le nombre de transactions."""

    HIGHER = "higher"
    LOWER = "lower"
    NONE = "none"


@dataclass(frozen=True, slots=True)
class Measure:
    label: str
    better: Better
    value_of: Callable[[BacktestMetrics], float | None]
    text_of: Callable[[BacktestMetrics, str], str]


# Décimales affichées : montants au centime, pourcentages au dixième, ratios au centième
CENTS = 2
PERCENT_TENTHS = 3
RATIO_DIGITS = 2


def _displayed(value: Decimal | float | None, digits: int) -> float | None:
    """Une valeur arrondie comme elle s'écrit : 9,9547 et 9,9479 USD (9,95 tous deux) sont à
    égalité, aucune n'est dite meilleure."""
    return None if value is None else float(rounded(Decimal(str(value)), digits))


# Les mêmes lignes, dans le même ordre, que le tableau de l'écran (MetricsComparisonTable.tsx)
MEASURES = (
    Measure(
        "Valeur finale",
        Better.HIGHER,
        lambda metrics: _displayed(metrics.final_value, CENTS),
        lambda metrics, currency: money(metrics.final_value, currency),
    ),
    Measure(
        "Rendement",
        Better.HIGHER,
        lambda metrics: _displayed(metrics.total_return, PERCENT_TENTHS),
        lambda metrics, _: percent(metrics.total_return),
    ),
    Measure(
        "Rendement annualisé",
        Better.HIGHER,
        lambda metrics: _displayed(metrics.annualized_return, PERCENT_TENTHS),
        lambda metrics, _: _optional(metrics.annualized_return, percent),
    ),
    Measure(
        "Volatilité annualisée",
        Better.LOWER,
        lambda metrics: _displayed(metrics.annualized_volatility, PERCENT_TENTHS),
        lambda metrics, _: _optional(metrics.annualized_volatility, rate),
    ),
    Measure(
        "Ratio de Sharpe",
        Better.HIGHER,
        lambda metrics: _displayed(metrics.sharpe_ratio, RATIO_DIGITS),
        lambda metrics, _: _optional(metrics.sharpe_ratio, _ratio),
    ),
    Measure(
        "Drawdown maximal",
        Better.LOWER,
        lambda metrics: _displayed(metrics.max_drawdown, PERCENT_TENTHS),
        lambda metrics, _: percent(-metrics.max_drawdown),
    ),
    Measure(
        "Transactions",
        Better.NONE,
        lambda metrics: float(metrics.trade_count),
        lambda metrics, _: str(metrics.trade_count),
    ),
    Measure(
        "Frais payés",
        Better.LOWER,
        lambda metrics: _displayed(metrics.fees_paid, CENTS),
        lambda metrics, currency: money(metrics.fees_paid, currency),
    ),
    Measure(
        "Fourchette et impact",
        Better.LOWER,
        lambda metrics: _displayed(metrics.execution_costs, CENTS),
        lambda metrics, currency: money(metrics.execution_costs, currency),
    ),
)


def _measures_table(
    backtest: StoredBacktest, styles: dict[str, ParagraphStyle], width: float
) -> Table:
    strategies = backtest.strategies
    cell = styles["cell"]
    rows = [
        [Paragraph("<b>Mesure</b>", cell)]
        + [Paragraph(f"<b>{xml(strategy.name)}</b>", cell) for strategy in strategies]
    ]
    for measure in MEASURES:
        best = best_index(
            [measure.value_of(strategy.metrics) for strategy in strategies], measure.better
        )
        texts = [
            xml(measure.text_of(strategy.metrics, backtest.currency)) for strategy in strategies
        ]
        rows.append(
            [Paragraph(measure.label, cell)]
            + [
                Paragraph(f"<b>{text}</b>" if rank == best else text, cell)
                for rank, text in enumerate(texts)
            ]
        )
    first_column = 34 * mm
    other = (width - first_column) / max(1, len(strategies))
    table = Table(rows, colWidths=[first_column] + [other] * len(strategies), repeatRows=1)
    table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor(SURFACE_COLOR)),
                ("LINEBELOW", (0, 0), (-1, -1), 0.4, colors.HexColor(BORDER_COLOR)),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), CELL_PADDING),
                ("RIGHTPADDING", (0, 0), (-1, -1), CELL_PADDING),
            ]
        )
    )
    return table


def best_index(values: Sequence[float | None], better: Better) -> int | None:
    """L'indice de la meilleure valeur d'une ligne, ou None (sans sens, égalité, une seule)."""
    known = [(value, index) for index, value in enumerate(values) if value is not None]
    if better is Better.NONE or len(known) < 2:
        return None
    ordered = sorted(known, key=lambda item: item[0], reverse=better is Better.HIGHER)
    (first, first_index), (second, _) = ordered[0], ordered[1]
    return None if first == second else first_index


def _rules(strategy: StoredStrategy, styles: dict[str, ParagraphStyle]) -> KeepTogether:
    origin = "" if strategy.template_id is not None else " (construite sans code)"
    sentences = "<br/>".join(f"• {xml(sentence)}" for sentence in describe_rules(strategy.rules))
    return KeepTogether(
        [
            Paragraph(f"<b>{xml(strategy.name)}</b>{origin}", styles["body"]),
            Paragraph(sentences, styles["muted"]),
            Spacer(1, 2 * mm),
        ]
    )


def _ratio(value: float) -> str:
    return decimal_text(Decimal(str(value)), 2)


def _optional(value: float | None, render: Callable[[float], str]) -> str:
    return NO_VALUE if value is None else render(value)


def _explanations(backtest: StoredBacktest, styles: dict[str, ParagraphStyle]) -> list[Flowable]:
    """Le rapport expliqué de chaque stratégie, une partie par paragraphe."""
    explained = explain_backtest(backtest.strategies, backtest.initial_capital, backtest.currency)
    flowables: list[Flowable] = []
    for strategy in backtest.strategies:
        flowables.append(Paragraph(f"<b>{xml(strategy.name)}</b>", styles["body"]))
        flowables.extend(
            Paragraph(
                f"<i>{xml(section.title)}</i> : {xml(' '.join(section.sentences))}", styles["body"]
            )
            for section in explained[strategy.key]
        )
        flowables.append(Spacer(1, 2 * mm))
    return flowables
