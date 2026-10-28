import type { IndicatorKind } from "@/shared/lib/api/generated/market-engine";
import type { GlossaryCode } from "@/shared/lib/glossary";

export interface IndicatorChoice {
  /** Écriture envoyée au serveur, ex. « SMA:20 » (fiches F-ANA) */
  spec: string;
  label: string;
  kind: IndicatorKind;
  /** Réglage de ce choix, ajouté sous la définition du glossaire dans la bulle. */
  context: string;
}

/** Au plus 4 indicateurs à la fois : pas plus de 6 séries lisibles sur un graphique (docs/02 §6). */
export const MAX_SELECTED_INDICATORS = 4;

/** Réglages usuels proposés (ANA-01) ; les périodes sont celles des manuels. */
export const INDICATOR_CHOICES: IndicatorChoice[] = [
  {
    spec: "SMA:20",
    label: "Moyenne mobile 20",
    kind: "SMA",
    context: "Ici : moyenne des clôtures des 20 dernières bougies.",
  },
  {
    spec: "SMA:50",
    label: "Moyenne mobile 50",
    kind: "SMA",
    context: "Ici : moyenne des clôtures des 50 dernières bougies.",
  },
  {
    spec: "SMA:200",
    label: "Moyenne mobile 200",
    kind: "SMA",
    context: "Ici : moyenne des clôtures des 200 dernières bougies, la tendance de fond.",
  },
  {
    spec: "EMA:20",
    label: "Moyenne exponentielle 20",
    kind: "EMA",
    context: "Ici : sur 20 bougies, les plus récentes comptant davantage.",
  },
  {
    spec: "BOLLINGER:20:2",
    label: "Bandes de Bollinger (20, 2)",
    kind: "BOLLINGER",
    context: "Ici : moyenne sur 20 bougies, bandes à 2 écarts-types.",
  },
  {
    spec: "RSI:14",
    label: "RSI 14",
    kind: "RSI",
    context: "Ici : calculé sur 14 bougies ; les seuils de 30 et 70 sont tracés.",
  },
  {
    spec: "MACD:12:26:9",
    label: "MACD (12, 26, 9)",
    kind: "MACD",
    context: "Ici : moyennes de 12 et 26 bougies, ligne de signal sur 9.",
  },
  {
    spec: "ATR:14",
    label: "ATR 14",
    kind: "ATR",
    context: "Ici : amplitude moyenne des 14 dernières bougies.",
  },
];

/** Terme du glossaire central (EXT-08) qui explique chaque indicateur. */
export const INDICATOR_GLOSSARY_CODES: Record<IndicatorKind, GlossaryCode> = {
  SMA: "sma",
  EMA: "ema",
  BOLLINGER: "bollinger-bands",
  RSI: "rsi",
  MACD: "macd",
  ATR: "atr",
};

export function indicatorChoice(spec: string): IndicatorChoice | undefined {
  return INDICATOR_CHOICES.find((choice) => choice.spec === spec);
}
