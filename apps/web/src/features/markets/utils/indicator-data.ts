import type {
  IndicatorKind,
  IndicatorPane,
  IndicatorsResponse,
} from "@/shared/lib/api/generated/market-engine";
import { formatNumber } from "@/shared/i18n/format";

import { decimalsOf } from "./price-format";

/**
 * Rôle d'une courbe, d'où vient sa couleur : `main` prend la couleur de l'indicateur, `secondary`
 * une couleur voisine (ligne de signal), `histogram` la couleur du gain ou de la perte.
 */
export type LineTone = "main" | "secondary" | "histogram";

export interface ChartIndicatorLine {
  key: string;
  label: string;
  tone: LineTone;
  points: { time: number; value: number }[];
}

export interface ChartIndicator {
  spec: string;
  kind: IndicatorKind;
  pane: IndicatorPane;
  /** Rang de l'indicateur : la couleur de la palette des graphiques qui lui revient */
  colorSlot: number;
  lines: ChartIndicatorLine[];
}

const TONE_OF_KEY: Record<string, LineTone> = {
  signal: "secondary",
  histogram: "histogram",
};

/** Courbes prêtes à dessiner, temps en secondes UTC comme les bougies (chart-data.ts). */
export function toChartIndicators(response: IndicatorsResponse): ChartIndicator[] {
  return response.indicators.map((indicator, index) => ({
    spec: indicator.spec,
    kind: indicator.kind,
    pane: indicator.pane,
    colorSlot: index,
    lines: indicator.lines.map((line) => ({
      key: line.key,
      label: line.label,
      tone: TONE_OF_KEY[line.key] ?? "main",
      points: line.points.map((point) => ({
        time: Date.parse(point.time) / 1_000,
        value: point.value,
      })),
    })),
  }));
}

/**
 * Dernière valeur de la courbe principale (légende du graphique) : la moyenne pour les bandes de
 * Bollinger, la première courbe pour les autres.
 */
export function latestValue(indicator: ChartIndicator): number | null {
  const main = indicator.lines.find((line) => line.key === "middle") ?? indicator.lines[0];
  return main?.points.at(-1)?.value ?? null;
}

/**
 * Valeur lisible : le RSI de 0 à 100 avec une décimale, les autres dans l'unité du prix avec les
 * décimales du pas de cotation.
 */
export function formatIndicatorValue(kind: IndicatorKind, value: number, tickSize: string): string {
  return kind === "RSI" ? formatNumber(value, 1) : formatNumber(value, decimalsOf(tickSize));
}

/** Lecture du RSI (Wilder) : surachat au-dessus de 70, survente au-dessous de 30. */
export const RSI_OVERBOUGHT = 70;
export const RSI_OVERSOLD = 30;

export function rsiReading(value: number): string {
  if (value > RSI_OVERBOUGHT) {
    return "surachat";
  }
  if (value < RSI_OVERSOLD) {
    return "survente";
  }
  return "zone neutre";
}
