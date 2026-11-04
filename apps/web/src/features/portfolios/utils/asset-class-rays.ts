/** Le rayon de chaque classe d'actifs (docs/02 §2) ; les liquidités ont le leur, neutre. */
const RAY_TOKENS: Record<string, string> = {
  EQUITY: "--ray-equity",
  BOND: "--ray-bond",
  COMMODITY: "--ray-commodity",
  FOREX: "--ray-forex",
  CASH: "--ray-cash",
};

/** Couleur CSS du rayon d'une classe d'actifs. */
export function rayColorOf(assetClass: string): string {
  return `var(${RAY_TOKENS[assetClass] ?? "--ray-cash"})`;
}
