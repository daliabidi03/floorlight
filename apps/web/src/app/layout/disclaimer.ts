import { interruptionExplanation } from "@/features/markets/utils/real-delayed";
import type { MarketStatusResponse } from "@/shared/lib/api/generated/market-engine";

/** Fin du bandeau, la même dans tous les modes (NFR-10). */
export const DISCLAIMER_TAIL = "argent virtuel · aucun conseil en investissement";

/** Avant la connexion, ou sans accès aux marchés : le mode n'est pas connu, rien n'est promis. */
const UNKNOWN_MODE = "Prix réels de sources publiques ou simulés, toujours signalés";

/** Le mode en quelques mots, pour la ligne unique du bandeau sur téléphone. */
function shortPricesDescription(status: MarketStatusResponse | null): string {
  if (status === null) {
    return "Prix réels ou simulés";
  }
  if (!status.isFeedRunning) {
    return "Prix figés";
  }
  if (status.mode === "HISTORICAL_REPLAY") {
    return "Prix rejoués";
  }
  if (status.mode === "SIMULATED") {
    return "Prix simulés";
  }
  if (interruptionExplanation(status.realDelayed, "UTC") !== null) {
    return "Derniers vrais prix";
  }
  return "Prix réels ou différés";
}

/** Bandeau court sur téléphone : même vérité sur le mode, sans prendre trois lignes d'écran. */
export function shortDisclaimerText(status: MarketStatusResponse | null): string {
  return `${shortPricesDescription(status)} · argent virtuel · aucun conseil`;
}

/** Bandeau sur grand écran : une phrase courte ; le détail des sources est dans la pastille de séance. */
export function bannerText(status: MarketStatusResponse | null): string {
  return `${shortPricesDescription(status)} · ${DISCLAIMER_TAIL}`;
}

/**
 * D'où viennent les prix affichés, selon le mode du moteur de marché (règle d'or 6 : jamais un prix
 * simulé présenté comme réel). Décision du 28/10/2026 : le bandeau dit la vérité du mode actif.
 */
export function pricesDescription(status: MarketStatusResponse | null): string {
  if (status === null) {
    return UNKNOWN_MODE;
  }
  if (!status.isFeedRunning) {
    return "Prix figés : le moteur de marché ne publie plus, derniers prix connus affichés";
  }
  if (status.mode === "HISTORICAL_REPLAY") {
    return "Prix historiques rejoués";
  }
  if (status.mode === "SIMULATED") {
    return "Prix simulés par le moteur de marché";
  }
  if (interruptionExplanation(status.realDelayed, "UTC") !== null) {
    return "Fil interrompu : les sources réelles ne répondent pas, derniers vrais prix affichés avec leur heure, aucun prix simulé à leur place";
  }
  return "Prix réels de sources publiques, en direct ou différés selon la source ; instruments sans source réelle simulés et signalés";
}

/** Texte complet du bandeau toujours visible (NFR-10). */
export function disclaimerText(status: MarketStatusResponse | null): string {
  return `${pricesDescription(status)} · ${DISCLAIMER_TAIL}`;
}
