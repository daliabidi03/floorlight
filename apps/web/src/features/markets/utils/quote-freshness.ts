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
  /**
   * Dans une ligne de tableau : « délai Yahoo : 15 min », « cours BCT du … »… ; vide si rien à dire.
   * Une seule formulation pour une même source, quelle que soit la place (EXT-242).
   */
  short: string;
  /** Sur la fiche : d'où vient le prix, avec quel délai, de quand il date. */
  long: string;
}

/** Ce que l'écran sait de l'instrument pour dater et expliquer son prix. */
type QuotedInstrument = Pick<
  InstrumentSummary,
  "symbol" | "quoteProvider" | "quoteDelayMinutes" | "simulatedReason"
>;

/** Si market-engine, plus ancien, ne donne pas la raison. */
const NO_SOURCE_REASON = "Aucune source gratuite et autorisée ne publie ses cours.";

interface QuoteTiming {
  source: DataSource;
  quotedAt: string;
  /** Le fournisseur ne répond plus depuis cet instant : le prix est son dernier vrai cours. */
  feedInterruptedSince?: string | null;
}

const PROVIDER_NAMES: Record<string, string> = {
  YAHOO_FINANCE: "Yahoo Finance",
  BCT: "La Banque centrale de Tunisie",
  OFFICIAL_CURVE: "La source de la courbe officielle",
};

/**
 * Ce que l'écran dit de chaque cotation, honnêtement (ADR-010) : un prix réel donne son
 * fournisseur, le délai que celui-ci publie pour la place et l'heure du cours ; un prix simulé dit
 * pourquoi il l'est. Jamais un prix simulé présenté comme réel.
 */
export function quoteFreshness(
  instrument: QuotedInstrument,
  quote: QuoteTiming,
  realDelayed: RealDelayedResponse | null | undefined,
  timezone: string,
): QuoteFreshness {
  // Avec la date : place fermée, le dernier cours peut dater de la veille
  const quotedAt = formatDateTimeSeconds(new Date(quote.quotedAt), timezone);
  const interruptedSince = quote.feedInterruptedSince ?? null;
  if (interruptedSince !== null && quote.source !== "SIMULATED") {
    // EXT-56 : le dernier vrai cours reste, jamais un prix simulé à sa place
    const since = formatDateTimeSeconds(new Date(interruptedSince), timezone);
    const provider = PROVIDER_NAMES[instrument.quoteProvider ?? ""] ?? "La source";
    return {
      short: "fil interrompu",
      long: `Fil interrompu depuis le ${since} : ${provider} ne répond plus. Voici son dernier vrai cours, du ${quotedAt}. Aucun prix simulé ne le remplace.`,
    };
  }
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
  instrument: QuotedInstrument,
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
      // Jamais « temps réel » : aucun délai chez Yahoo, relevé par intervalles ici (AUD-24)
      short: "délai Yahoo : aucun",
      long: `Sans délai chez Yahoo Finance, relevé par Floorlight par intervalles : cours du ${quotedAt}.`,
    };
  }
  if (delay === null) {
    return {
      // La fiche le dit : sous chaque prix, la même phrase se répétait sur toute la liste
      short: "",
      long: `Yahoo Finance ne publie pas le délai de cette place : cours du ${quotedAt}.`,
    };
  }
  return {
    short: `délai Yahoo : ${String(delay)} min`,
    long: `Différé de ${String(delay)} min par Yahoo Finance : cours du ${quotedAt}.`,
  };
}

function simulatedFreshness(
  instrument: QuotedInstrument,
  realDelayed: RealDelayedResponse | null | undefined,
): QuoteFreshness {
  if (instrument.quoteProvider === null) {
    // EXT-58 : la raison exacte, donnée par market-engine pour chaque instrument sans source
    return {
      short: "",
      long: `Prix simulé. ${instrument.simulatedReason ?? NO_SOURCE_REASON}`,
    };
  }
  const provider = realDelayed?.providers.find(
    (item) => item.provider === instrument.quoteProvider,
  );
  if (provider === undefined) {
    // Plateforme en mode Simulé : l'administrateur l'a choisi
    return { short: "", long: "Prix simulé : la plateforme est en mode Simulé." };
  }
  if (provider.notFound?.includes(instrument.symbol) === true) {
    return {
      short: "symbole inconnu",
      long: `Prix simulé : ${provider.name} ne connaît pas ce symbole, aucun vrai cours n'est disponible.`,
    };
  }
  const reason = providerFallbackReason(provider);
  return reason === null
    ? {
        short: "",
        long: `Prix simulé en attendant le premier vrai cours de la source : ${provider.name}.`,
      }
    : {
        short: "",
        long: `Prix simulé : ${reason}, et aucun vrai cours n'est encore connu pour cet instrument. Il sera remplacé dès la première réponse.`,
      };
}
