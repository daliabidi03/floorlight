import { formatNumber } from "@/shared/i18n/format";
import type { ShockVariable, VariableLinkResponse } from "@/shared/lib/api/generated/risk-lab";

export interface GraphNode {
  variable: ShockVariable;
  label: string;
  column: number;
  row: number;
}

export interface GraphLayout {
  nodes: GraphNode[];
  columns: number;
  rows: number;
}

/** Une relation se nomme par ses deux bouts ; le retard la distingue de sa sœur sans retard. */
export function linkKey(link: Pick<VariableLinkResponse, "source" | "target" | "lag">): string {
  return `${link.source}-${link.target}-${String(link.lag)}`;
}

/**
 * Les variables en trois colonnes, lues de gauche à droite (EXT-168) : les causes seules, les
 * variables qui sont cause et conséquence, les conséquences seules. L'ordre des lignes suit celui
 * des relations, donc celui de l'API.
 */
export function linkGraphLayout(links: VariableLinkResponse[]): GraphLayout {
  const labels = new Map<ShockVariable, string>();
  const sources = new Set<ShockVariable>();
  const targets = new Set<ShockVariable>();
  for (const link of links) {
    labels.set(link.source, link.sourceLabel);
    labels.set(link.target, link.targetLabel);
    sources.add(link.source);
    targets.add(link.target);
  }
  const columnOf = (variable: ShockVariable) => {
    if (!targets.has(variable)) {
      return 0;
    }
    return sources.has(variable) ? 1 : 2;
  };
  const rowsUsed = [0, 0, 0];
  const nodes: GraphNode[] = [];
  for (const [variable, label] of labels) {
    const column = columnOf(variable);
    nodes.push({ variable, label, column, row: rowsUsed[column] ?? 0 });
    rowsUsed[column] = (rowsUsed[column] ?? 0) + 1;
  }
  return {
    nodes,
    columns: rowsUsed.filter((count) => count > 0).length,
    rows: Math.max(0, ...rowsUsed),
  };
}

/** « t = 5,41 · R² = 0,65 · 25 ans (1996 à 2020), Tunisie » : la qualité d'une relation. */
export function linkQualityText(link: VariableLinkResponse): string {
  return [
    `t = ${formatNumber(link.tValue, 2)}`,
    `R² = ${formatNumber(link.rSquared, 2)}`,
    `${String(link.observations)} ans (${String(link.firstYear)} à ${String(link.lastYear)}), ${link.country}`,
  ].join(" · ");
}

/** « Tourisme → Croissance du PIB, un an après » : les deux bouts, et le retard s'il y en a. */
export function linkTitle(link: VariableLinkResponse): string {
  const lag =
    link.lag === 0 ? "" : `, ${link.lag === 1 ? "un an" : `${String(link.lag)} ans`} après`;
  return `${link.sourceLabel} → ${link.targetLabel}${lag}`;
}
