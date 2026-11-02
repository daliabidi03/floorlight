import { DEFAULT_TEMPLATE_IDS } from "./backtest-form";

/**
 * Préréglages du formulaire de backtest (B3, ADR-022 D14) : des comparaisons prêtes à lancer, sur
 * l'instrument choisi. Chacun remplit les stratégies, la période et les protections ; tout reste
 * modifiable ensuite.
 */
export interface BacktestPreset {
  id: string;
  label: string;
  description: string;
  templateIds: string[];
  /** Années d'historique, comptées depuis la dernière séance disponible. */
  years: number;
  /** En pourcentage du prix d'entrée ; vide : aucune protection commune. */
  stopLoss: string;
  takeProfit: string;
}

export const BACKTEST_PRESETS: BacktestPreset[] = [
  {
    id: "classiques",
    label: "Les classiques",
    description: "Les quatre stratégies de référence, sur 5 ans.",
    templateIds: DEFAULT_TEMPLATE_IDS,
    years: 5,
    stopLoss: "",
    takeProfit: "",
  },
  {
    id: "tendance",
    label: "Suivre la tendance",
    description: "Moyennes mobiles et momentum face à l'achat-conservation, sur 2 ans.",
    templateIds: ["buy-and-hold", "moving-average-crossover", "momentum"],
    years: 2,
    stopLoss: "",
    takeProfit: "",
  },
  {
    id: "retournements",
    label: "Jouer les retournements",
    description:
      "RSI et retour à la moyenne, protégés (stop-loss 5 %, take-profit 10 %), sur 1 an.",
    templateIds: ["buy-and-hold", "rsi-reversal", "mean-reversion"],
    years: 1,
    stopLoss: "5",
    takeProfit: "10",
  },
];
