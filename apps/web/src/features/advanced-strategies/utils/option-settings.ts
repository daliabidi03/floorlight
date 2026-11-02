import type {
  OptionStrategyRequest,
  OptionStrategyShapeResponse,
  StrategyKind,
} from "@/shared/lib/api/generated/market-engine";

/** Ce que l'utilisateur règle dans le laboratoire des options (FOR-04). */
export interface OptionSettings {
  symbol: string;
  strategy: StrategyKind;
  /** Prix d'exercice en part du cours (1.05 = 105 %), du plus bas au plus haut. */
  moneyness: number[];
  days: number;
  quantity: number;
  /** Volatilité et taux choisis ; null : ceux du marché (volatilité historique, taux directeur). */
  volatility: number | null;
  annualRate: number | null;
}

/** À l'ouverture : un call couvert sur Coca-Cola, l'exemple des leçons, à 3 mois, un contrat. */
export const DEFAULT_SETTINGS: OptionSettings = {
  symbol: "KO",
  strategy: "COVERED_CALL",
  moneyness: [1.05],
  days: 91,
  quantity: 100,
  volatility: null,
  annualRate: null,
};

export const MIN_QUANTITY = 1;
export const MAX_QUANTITY = 100_000;

/** Changer de stratégie reprend ses prix d'exercice par défaut. */
export function withStrategy(
  settings: OptionSettings,
  shape: OptionStrategyShapeResponse,
): OptionSettings {
  return { ...settings, strategy: shape.kind, moneyness: [...shape.defaultMoneyness] };
}

/**
 * Déplacer un prix d'exercice garde l'ordre du plus bas au plus haut : le curseur bas s'arrête un
 * cran sous le haut, et inversement.
 */
export function withMoneyness(
  settings: OptionSettings,
  index: number,
  value: number,
  step: number,
): OptionSettings {
  const moneyness = [...settings.moneyness];
  const lower = moneyness[index - 1];
  const higher = moneyness[index + 1];
  let bounded = value;
  if (lower !== undefined) {
    bounded = Math.max(bounded, lower + step);
  }
  if (higher !== undefined) {
    bounded = Math.min(bounded, higher - step);
  }
  moneyness[index] = Math.round(bounded * 100) / 100;
  return { ...settings, moneyness };
}

export function toOptionRequest(settings: OptionSettings): OptionStrategyRequest {
  return {
    symbol: settings.symbol,
    strategy: settings.strategy,
    moneyness: settings.moneyness,
    days: settings.days,
    quantity: settings.quantity,
    volatility: settings.volatility,
    annualRate: settings.annualRate,
  };
}
