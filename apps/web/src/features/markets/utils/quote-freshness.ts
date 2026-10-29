import type {
  DataSource,
  InstrumentSummary,
  RealDelayedResponse,
} from "@/shared/lib/api/generated/market-engine";
import { formatDateTimeSeconds, formatDayIn } from "@/shared/i18n/format";

import { providerFallbackReason } from "./real-delayed";

/** Une cotation officielle de la BCT vaut pour sa journée, à Tunis. */
const BCT_TIMEZONE = "Africa/Tunis";
/** Une courbe de taux officielle vaut pour sa journée, datée en UTC par market-engine. */
const CURVE_DAY_TIMEZONE = "UTC";

export interface QuoteFreshness {
  /** Dans une ligne de tableau : « différé 15 min », « temps réel »… ; vide si rien à dire. */
  short: string;
  /** Sur la fiche : d'où vient le prix, avec quel délai, de quand il date. */
  long: string;
}

interface QuoteTiming {
  source: DataSource;
  quotedAt: string;
}

/**
 * Ce que l'écran dit de chaque cotation, honnêtement (ADR-010) : un prix réel donne son
 * fournisseur, le délai que celui-ci publie pour la place et l'heure du cours ; un prix simulé dit
 * pourquoi il l'est. Jamais un prix simulé présenté comme réel.
 */
export function quoteFreshness(
  instrument: Pick<InstrumentSummary, "quoteProvider" | "quoteDelayMinutes">,
  quote: QuoteTiming,
  realDelayed: RealDelayedResponse | null | undefined,
  timezone: string,
): QuoteFreshness {
  // Avec la date : place fermée, le dernier cours peut dater de la veille
  const quotedAt = formatDateTimeSeconds(new Date(quote.quotedAt), timezone);
  switch (quote.source) {
    case "HISTORICAL_REPLAY":
      return { short: "", long: "Rejeu historique : prix du passé, rejoué en accéléré." };
    case "REAL_DELAYED":
      return realFreshness(instrument, quote, quotedAt);
    case "SIMULATED":
      return simulatedFreshness(instrument, realDelayed);
    case "COMPUTED_FROM_CURVE": {
      const day = formatDayIn(quote.quotedAt, CURVE_DAY_TIMEZONE);
      return {
        short: `courbe du ${day}`,
        long: `Prix calculé sur la courbe de taux officielle du ${day}, plus l'écart de crédit de l'émetteur : ce n'est pas une cotation de marché. La courbe est publiée une fois par jour ouvré ; sa source est citée avec le rendement de l'obligation.`,
      };
    }
  }
}

function realFreshness(
  instrument: Pick<InstrumentSummary, "quoteProvider" | "quoteDelayMinutes">,
  quote: QuoteTiming,
  quotedAt: string,
): QuoteFreshness {
  if (instrument.quoteProvider === "BCT") {
    const day = formatDayIn(quote.quotedAt, BCT_TIMEZONE);
    return {
      short: `cours BCT du ${day}`,
      long: `Cours officiel de la Banque centrale de Tunisie, journée du ${day} : un seul cours par jour, publié avec un jour ouvré de retard environ.`,
    };
  }
  const delay = instrument.quoteDelayMinutes;
  if (delay === 0) {
    return {
      short: "temps réel",
      long: `Temps réel chez Yahoo Finance : cours du ${quotedAt}.`,
    };
  }
  if (delay === null) {
    return {
      short: "délai non publié",
      long: `Yahoo Finance ne publie pas le délai de cette place : cours du ${quotedAt}.`,
    };
  }
  return {
    short: `différé ${String(delay)} min`,
    long: `Différé de ${String(delay)} min par Yahoo Finance : cours du ${quotedAt}.`,
  };
}

function simulatedFreshness(
  instrument: Pick<InstrumentSummary, "quoteProvider">,
  realDelayed: RealDelayedResponse | null | undefined,
): QuoteFreshness {
  if (instrument.quoteProvider === null) {
    return {
      short: "",
      long: "Prix simulé : aucune source gratuite ne publie les cours de cet instrument.",
    };
  }
  const provider = realDelayed?.providers.find(
    (item) => item.provider === instrument.quoteProvider,
  );
  if (provider === undefined) {
    // Plateforme en mode Simulé : l'administrateur l'a choisi
    return { short: "", long: "Prix simulé : la plateforme est en mode Simulé." };
  }
  const reason = providerFallbackReason(provider);
  return reason === null
    ? {
        short: "",
        long: `Prix simulé en attendant la première cotation de la source : ${provider.name}.`,
      }
    : {
        short: "repli",
        long: `Prix simulé : ${reason}, la simulation repart du dernier cours réel.`,
      };
}
