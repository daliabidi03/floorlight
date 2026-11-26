import type { InstrumentDetail } from "@/shared/lib/api/generated/market-engine";

type QuotedInstrument = Pick<
  InstrumentDetail,
  "quoteProvider" | "quoteDelayMinutes" | "simulatedReason"
>;

/**
 * D'où viennent les cours d'un instrument, pour la bande « Données et provenance » : la nature
 * exacte de sa source (EXT-242, V-39). Une obligation est calculée sur une courbe officielle, ce
 * n'est pas une cotation ; la BCT publie un cours par jour ; Yahoo Finance dit son délai, ou qu'il
 * ne le publie pas. Une valeur simulée le dit, avec sa raison.
 */
export function quoteProvenanceText(instrument: QuotedInstrument): string {
  switch (instrument.quoteProvider) {
    case null:
      return `Toujours simulé${instrument.simulatedReason == null ? "" : ` : ${instrument.simulatedReason}`}`;
    case "OFFICIAL_CURVE":
      return "Prix calculé sur la courbe officielle des taux, une fois par jour ouvré";
    case "BCT":
      return "Cours officiel de la Banque centrale de Tunisie, un par jour";
    case "YAHOO_FINANCE":
      if (instrument.quoteDelayMinutes === null) {
        return "Yahoo Finance, délai de cette place non publié";
      }
      return instrument.quoteDelayMinutes === 0
        ? "Yahoo Finance, sans délai annoncé, relevé par intervalles"
        : `Yahoo Finance, différé de ${String(instrument.quoteDelayMinutes)} min`;
  }
}
