export type Trend = "up" | "down" | "flat";

/** Le sens d'une variation : hausse, baisse, ou ni l'une ni l'autre. */
export function trendOf(value: number): Trend {
  return value > 0 ? "up" : value < 0 ? "down" : "flat";
}
