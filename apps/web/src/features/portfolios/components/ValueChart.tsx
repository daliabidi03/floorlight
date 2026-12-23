import { ColorType, createChart, type IChartApi, LineSeries, LineStyle } from "lightweight-charts";
import { useEffect, useRef } from "react";

import { readChartColors } from "@/features/markets/utils/chart-theme";
import { formatNumber } from "@/shared/i18n/format";
import { ChartReveal } from "@/shared/ui/motion/ChartReveal";

/** La hauteur par défaut ; la carte compacte des portefeuilles en prend une plus basse. */
const CHART_HEIGHT = 280;
const LINE_WIDTH = 2;

interface ValueChartProps {
  points: { time: string; value: number }[];
  benchmarkPoints: { time: string; value: number }[];
  /** Décimales de la devise du portefeuille */
  decimals: number;
  /** Ce que montre le graphique, pour les lecteurs d'écran */
  description: string;
  /** Hauteur en pixels, réservée avant le dessin (aucun décalage de mise en page). */
  height?: number;
}

/**
 * Courbe de valeur du portefeuille et de l'indice ramené au même départ (UI-05) : deux lignes, l'une
 * pleine, l'autre en tirets (la couleur n'est jamais le seul signal).
 */
export function ValueChart({
  points,
  benchmarkPoints,
  decimals,
  description,
  height = CHART_HEIGHT,
}: ValueChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (container === null) {
      return undefined;
    }
    let chart: IChartApi | null = null;
    const draw = () => {
      chart?.remove();
      const colors = readChartColors();
      chart = createChart(container, {
        height,
        autoSize: true,
        // Logo TradingView gardé : attribution exigée par la licence (ADR-001)
        layout: {
          background: { type: ColorType.Solid, color: colors.background },
          textColor: colors.text,
          fontFamily: colors.font,
          attributionLogo: true,
        },
        grid: { vertLines: { color: colors.grid }, horzLines: { color: colors.grid } },
        localization: {
          locale: "fr-FR",
          priceFormatter: (price: number) => formatNumber(price, decimals),
        },
      });
      const portfolio = chart.addSeries(LineSeries, {
        color: colors.palette[0],
        lineWidth: LINE_WIDTH,
        title: "Portefeuille",
      });
      portfolio.setData(points);
      const benchmark = chart.addSeries(LineSeries, {
        color: colors.palette[1],
        lineWidth: LINE_WIDTH,
        lineStyle: LineStyle.Dashed,
        title: "Indice",
      });
      benchmark.setData(benchmarkPoints);
      chart.timeScale().fitContent();
    };
    draw();
    // Le thème change : le graphique est redessiné avec les nouvelles couleurs
    const themeObserver = new MutationObserver(draw);
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    return () => {
      themeObserver.disconnect();
      chart?.remove();
    };
  }, [points, benchmarkPoints, decimals, height]);

  return (
    <figure className="flex flex-col gap-2">
      <figcaption className="sr-only">{description}</figcaption>
      <ChartReveal>
        <div ref={containerRef} className="min-w-0" style={{ height }} />
      </ChartReveal>
    </figure>
  );
}
