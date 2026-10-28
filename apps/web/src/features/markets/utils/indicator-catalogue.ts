import type { IndicatorKind } from "@/shared/lib/api/generated/market-engine";

/** Bulle « C'est quoi ? » d'un indicateur (docs/02 §4) : définition et exemple chiffré. */
export interface IndicatorExplanation {
  term: string;
  definition: string;
  example: string;
}

export interface IndicatorChoice {
  /** Écriture envoyée au serveur, ex. « SMA:20 » (fiches F-ANA) */
  spec: string;
  label: string;
  kind: IndicatorKind;
}

/** Au plus 4 indicateurs à la fois : pas plus de 6 séries lisibles sur un graphique (docs/02 §6). */
export const MAX_SELECTED_INDICATORS = 4;

/** Réglages usuels proposés (ANA-01) ; les périodes sont celles des manuels. */
export const INDICATOR_CHOICES: IndicatorChoice[] = [
  { spec: "SMA:20", label: "Moyenne mobile 20", kind: "SMA" },
  { spec: "SMA:50", label: "Moyenne mobile 50", kind: "SMA" },
  { spec: "SMA:200", label: "Moyenne mobile 200", kind: "SMA" },
  { spec: "EMA:20", label: "Moyenne exponentielle 20", kind: "EMA" },
  { spec: "BOLLINGER:20:2", label: "Bandes de Bollinger (20, 2)", kind: "BOLLINGER" },
  { spec: "RSI:14", label: "RSI 14", kind: "RSI" },
  { spec: "MACD:12:26:9", label: "MACD (12, 26, 9)", kind: "MACD" },
  { spec: "ATR:14", label: "ATR 14", kind: "ATR" },
];

/** Exemples identiques aux fiches F-ANA de docs/formules.md, calculés à la main. */
export const INDICATOR_EXPLANATIONS: Record<IndicatorKind, IndicatorExplanation> = {
  SMA: {
    term: "Moyenne mobile simple (SMA)",
    definition:
      "Moyenne des clôtures des N dernières bougies : elle lisse les à-coups et montre la tendance.",
    example: "SMA 3 de 10, 11 et 12 : (10 + 11 + 12) / 3 = 11.",
  },
  EMA: {
    term: "Moyenne mobile exponentielle (EMA)",
    definition:
      "Moyenne qui donne plus de poids aux dernières bougies : elle réagit plus vite que la SMA.",
    example: "EMA 3 (poids 0,5) : à 11, une clôture à 13 la porte à 0,5 × 13 + 0,5 × 11 = 12.",
  },
  BOLLINGER: {
    term: "Bandes de Bollinger",
    definition:
      "Une moyenne entourée de bandes à 2 écarts-types : un prix hors des bandes est inhabituel ; des bandes qui s'écartent annoncent plus de volatilité.",
    example: "10, 11 et 12 : moyenne 11, écart-type 0,82, bandes à 9,37 et 12,63.",
  },
  RSI: {
    term: "Indice de force relative (RSI)",
    definition:
      "Force des hausses face aux baisses, de 0 à 100 : au-dessus de 70, le marché est en surachat ; au-dessous de 30, en survente.",
    example: "Hausses moyennes 2/3, baisses moyennes 1/3 : RS = 2, RSI = 100 − 100 / 3 = 66,7.",
  },
  MACD: {
    term: "MACD",
    definition:
      "Écart entre une moyenne rapide (12) et une moyenne lente (26) ; quand il croise sa ligne de signal (9), la tendance change peut-être.",
    example:
      "EMA 12 à 101 et EMA 26 à 100 : MACD = 1, la tendance courte est au-dessus de la longue.",
  },
  ATR: {
    term: "Étendue moyenne vraie (ATR)",
    definition:
      "Amplitude moyenne d'une bougie, écarts d'ouverture compris : elle mesure la volatilité, dans l'unité du prix.",
    example: "Étendues vraies 2, 2 et 2, puis 3 : ATR 3 = (2 × 2 + 3) / 3 = 2,33.",
  },
};

export function indicatorChoice(spec: string): IndicatorChoice | undefined {
  return INDICATOR_CHOICES.find((choice) => choice.spec === spec);
}
