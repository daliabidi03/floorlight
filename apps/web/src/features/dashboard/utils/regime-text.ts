import type { RegimeResponse } from "@/shared/lib/api/generated/core-api";
import { formatPercent, formatRate } from "@/shared/i18n/format";

/**
 * Le régime du marché dit en clair (EXT-243, B.2, F-MKT-26) : un libellé court et une phrase d'une
 * ligne, construits par règles à partir des trois mesures, sans IA générative. Une mesure, jamais
 * une recommandation.
 */

export type RegimeTone = "up" | "down" | "flat";

const VOLATILITY_WORDS: Record<string, string> = {
  LOW: "volatilité basse",
  NORMAL: "volatilité dans la norme",
  HIGH: "volatilité élevée",
};

export function regimeLabel(regime: RegimeResponse): string {
  if (regime.direction === "NEUTRAL") {
    return "Régime sans tendance nette";
  }
  const direction = regime.direction === "RISING" ? "haussier" : "baissier";
  const strength = regime.strength === "STRONG" ? "marqué" : "modéré";
  return `Régime ${direction} ${strength}`;
}

export function regimeTone(regime: RegimeResponse): RegimeTone {
  return regime.direction === "RISING" ? "up" : regime.direction === "FALLING" ? "down" : "flat";
}

/** « 58 % des instruments en hausse, grands indices +2,1 % en 20 séances, volatilité basse. » */
export function regimeSentence(regime: RegimeResponse): string {
  const parts: string[] = [];
  if (regime.advancingShare !== null) {
    parts.push(`${formatRate(regime.advancingShare, 0)} des instruments en hausse`);
  }
  if (regime.indexTrend !== null) {
    parts.push(
      `grands indices ${formatPercent(regime.indexTrend)} en ${String(regime.sessions)} séances`,
    );
  }
  const volatility =
    regime.volatilityLevel === null ? undefined : VOLATILITY_WORDS[regime.volatilityLevel];
  if (volatility !== undefined) {
    parts.push(volatility);
  }
  const sentence = parts.join(", ");
  return sentence === "" ? "" : `${sentence.charAt(0).toUpperCase()}${sentence.slice(1)}.`;
}
