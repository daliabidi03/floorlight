import type { Timeframe } from "@/shared/lib/api/generated/market-engine";

export interface TimeframeChoice {
  value: Timeframe;
  /** Libellé court du bouton */
  label: string;
  /** Nom complet, lu par les lecteurs d'écran et repris dans le titre du graphique */
  name: string;
  /** Bougies demandées au serveur (2 000 au plus) */
  limit: number;
  /** Bougies visibles à l'ouverture ; les autres sont accessibles en dézoomant */
  visible: number;
}

/** Unités de temps du graphique (UI-07 : de 1 minute à 1 mois). */
export const TIMEFRAMES: TimeframeChoice[] = [
  { value: "M1", label: "1 min", name: "1 minute", limit: 720, visible: 120 },
  { value: "M5", label: "5 min", name: "5 minutes", limit: 576, visible: 144 },
  { value: "H1", label: "1 h", name: "1 heure", limit: 720, visible: 168 },
  { value: "D1", label: "1 j", name: "1 jour", limit: 1_300, visible: 130 },
  { value: "W1", label: "1 sem.", name: "1 semaine", limit: 1_100, visible: 156 },
  { value: "MN1", label: "1 mois", name: "1 mois", limit: 240, visible: 120 },
];

export const DEFAULT_TIMEFRAME: Timeframe = "D1";

/** Durée d'une bougie intrajournalière, en secondes ; les autres suivent le calendrier. */
export const INTRADAY_SECONDS: Partial<Record<Timeframe, number>> = {
  M1: 60,
  M5: 300,
  H1: 3_600,
};

export function timeframeChoice(timeframe: Timeframe): TimeframeChoice {
  const choice = TIMEFRAMES.find((item) => item.value === timeframe);
  if (choice === undefined) {
    throw new Error(`Unité de temps inconnue : ${timeframe}`);
  }
  return choice;
}

export function isIntraday(timeframe: Timeframe): boolean {
  return INTRADAY_SECONDS[timeframe] !== undefined;
}
