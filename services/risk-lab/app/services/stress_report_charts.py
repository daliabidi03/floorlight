"""Les dessins du rapport de stress test (EXT-72) : la chaîne de calcul et les trajectoires.

Des dessins vectoriels ReportLab : nets à toute taille, avec leurs étiquettes en texte. Chaque
courbe a un symbole et une couleur ; la légende est un tableau à côté (jamais la couleur seule).
"""

from collections.abc import Sequence

from reportlab.graphics.charts.lineplots import LinePlot
from reportlab.graphics.shapes import Drawing, Line, PolyLine, Rect, String
from reportlab.lib import colors

from app.services.stress_report_layout import ACCENT, BORDER, FONT, INK, MUTED, PERCENT, SURFACE

# Une couleur par banque, lisibles sur fond blanc et distinctes en gris
SERIES_COLORS = (
    "#5B3DF5",
    "#0E8A6A",
    "#C2410C",
    "#2563EB",
    "#A21CAF",
    "#4D7C0F",
    "#B45309",
    "#334155",
)
RED_LINE = "#C81E1E"
STEP_GAP = 14
STEP_HEIGHT = 58


def _wrap(text: str, width: int) -> list[str]:
    """Coupe un texte court en lignes d'au plus `width` caractères, sur les espaces."""
    lines: list[str] = []
    current = ""
    for word in text.split():
        candidate = f"{current} {word}".strip()
        if len(candidate) > width and current:
            lines.append(current)
            current = word
        else:
            current = candidate
    if current:
        lines.append(current)
    return lines


def chain_diagram(steps: Sequence[tuple[str, str]], width: float) -> Drawing:
    """Quatre étapes reliées par des flèches : du scénario aux zones."""
    count = len(steps)
    box = (width - STEP_GAP * (count - 1)) / count
    drawing = Drawing(width, STEP_HEIGHT + 4)
    for index, (title, text) in enumerate(steps):
        left = index * (box + STEP_GAP)
        frame = Rect(left, 2, box, STEP_HEIGHT, rx=4, ry=4)
        frame.fillColor = colors.HexColor(SURFACE)
        frame.strokeColor = colors.HexColor(BORDER)
        drawing.add(frame)
        drawing.add(
            String(
                left + 6,
                STEP_HEIGHT - 12,
                f"{index + 1}. {title}",
                fontName=f"{FONT}-Bold",
                fontSize=8,
                fillColor=colors.HexColor(INK),
            )
        )
        for line_index, line in enumerate(_wrap(text, int(box / 4.2))[:4]):
            drawing.add(
                String(
                    left + 6,
                    STEP_HEIGHT - 24 - line_index * 9,
                    line,
                    fontName=FONT,
                    fontSize=6.8,
                    fillColor=colors.HexColor(MUTED),
                )
            )
        if index < count - 1:
            arrow_left = left + box + 2
            middle = 2 + STEP_HEIGHT / 2
            drawing.add(
                Line(
                    arrow_left,
                    middle,
                    arrow_left + STEP_GAP - 4,
                    middle,
                    strokeColor=colors.HexColor(ACCENT),
                    strokeWidth=1.2,
                )
            )
            drawing.add(
                PolyLine(
                    [
                        arrow_left + STEP_GAP - 8,
                        middle + 3,
                        arrow_left + STEP_GAP - 4,
                        middle,
                        arrow_left + STEP_GAP - 8,
                        middle - 3,
                    ],
                    strokeColor=colors.HexColor(ACCENT),
                    strokeWidth=1.2,
                )
            )
    return drawing


def trajectories_chart(
    years: Sequence[int],
    series: Sequence[tuple[str, Sequence[float]]],
    minimum: float,
    width: float,
    height: float = 150,
) -> Drawing:
    """La solvabilité de chaque banque, du départ à la fin du scénario, et le minimum en rouge."""
    drawing = Drawing(width, height)
    plot = LinePlot()
    plot.x = 36
    plot.y = 22
    plot.width = int(width - 46)
    plot.height = int(height - 34)
    plot.data = [
        [(year, value * PERCENT) for year, value in zip(years, values, strict=True)]
        for _, values in series
    ]
    all_values = [value * PERCENT for _, values in series for value in values] + [minimum * PERCENT]
    low = min(all_values)
    high = max(all_values)
    margin = max((high - low) * 0.15, 0.5)
    plot.yValueAxis.valueMin = low - margin
    plot.yValueAxis.valueMax = high + margin
    plot.xValueAxis.valueMin = years[0] - 0.2
    plot.xValueAxis.valueMax = years[-1] + 0.2
    plot.xValueAxis.valueSteps = list(years)
    plot.xValueAxis.labelTextFormat = "%d"
    plot.yValueAxis.labelTextFormat = lambda value: f"{value:.0f} %"
    for axis in (plot.xValueAxis, plot.yValueAxis):
        axis.labels.fontName = FONT
        axis.labels.fontSize = 7
        axis.labels.fillColor = colors.HexColor(MUTED)
        axis.strokeColor = colors.HexColor(BORDER)
    for index in range(len(series)):
        line = plot.lines[index]
        line.strokeColor = colors.HexColor(SERIES_COLORS[index % len(SERIES_COLORS)])
        line.strokeWidth = 1.4
    drawing.add(plot)
    # Le minimum de solvabilité : une ligne rouge pointillée, nommée
    scale = plot.height / (plot.yValueAxis.valueMax - plot.yValueAxis.valueMin)
    level = plot.y + (minimum * PERCENT - plot.yValueAxis.valueMin) * scale
    drawing.add(
        Line(
            plot.x,
            level,
            plot.x + plot.width,
            level,
            strokeColor=colors.HexColor(RED_LINE),
            strokeWidth=0.8,
            strokeDashArray=[3, 2],
        )
    )
    drawing.add(
        String(
            plot.x + plot.width - 2,
            level + 3,
            f"minimum {minimum * PERCENT:.0f} %",
            fontName=FONT,
            fontSize=6.5,
            fillColor=colors.HexColor(RED_LINE),
            textAnchor="end",
        )
    )
    return drawing


def series_color(index: int) -> str:
    return SERIES_COLORS[index % len(SERIES_COLORS)]
