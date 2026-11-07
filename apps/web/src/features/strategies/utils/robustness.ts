import { formatNumber, formatPercent, formatRate } from "@/shared/i18n/format";
import type {
  HistogramBarResponse,
  StrategyTemplateResponse,
} from "@/shared/lib/api/generated/market-engine";
import type { Column } from "@/shared/ui/charts/ColumnChart";

/** Une stratégie se règle si la bibliothèque lui connaît au moins un réglage. */
export function isTunable(
  templateId: string | null,
  templates: readonly StrategyTemplateResponse[],
): boolean {
  const template = templates.find((item) => item.id === templateId);
  return template !== undefined && template.parameters.length > 0;
}

/** Les réglages d'un essai, lisibles : « Moyenne courte 5, moyenne longue 20 ». */
export function settingsText(
  parameters: Record<string, number>,
  labels: Record<string, string>,
): string {
  return Object.entries(parameters)
    .map(([name, value]) => `${labels[name] ?? name} ${formatNumber(value, 0, 2)}`)
    .join(", ");
}

/** La part des chemins, en points : l'axe gradue 5, 10, 15, jamais 0,05. */
const PERCENT = 100;

/** Une part sur l'axe ou dans l'infobulle : « 12 % ». */
export function shareText(points: number): string {
  return `${formatNumber(points, 0, 1)} %`;
}

/** Un histogramme de rendements (signés) en colonnes : part des chemins dans chaque tranche. */
export function returnColumns(bars: readonly HistogramBarResponse[]): Column[] {
  return bars.map((bar) => ({
    key: String(bar.low),
    axisLabel: formatPercent(bar.low, 0),
    title: `De ${formatPercent(bar.low)} à ${formatPercent(bar.high)}`,
    value: bar.share * PERCENT,
  }));
}

/** Un histogramme de baisses : elles s'écrivent sans signe, ce sont des niveaux. */
export function drawdownColumns(bars: readonly HistogramBarResponse[]): Column[] {
  return bars.map((bar) => ({
    key: String(bar.low),
    axisLabel: formatRate(bar.low, 0),
    title: `De ${formatRate(bar.low)} à ${formatRate(bar.high)}`,
    value: bar.share * PERCENT,
  }));
}
