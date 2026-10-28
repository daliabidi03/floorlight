import type { QuoteResponse } from "@/shared/lib/api/generated/core-api";

/**
 * Délai de regroupement des cotations reçues par WebSocket. Le moteur publie tous les instruments
 * au même tick : sans regroupement, chacune des 62 cotations redessinait l'écran Marchés, et un
 * processeur lent saturait (constaté en CI le 28/10/2026 : 4 s pour ouvrir une fiche). 50 ms
 * regroupent un tick entier et restent loin de la seconde permise entre la génération d'un prix
 * et son affichage (NFR-01).
 */
export const QUOTE_BATCH_DELAY_MS = 50;

/**
 * Regroupe les cotations reçues pendant `delayMs`, puis les applique d'un coup (le magasin garde
 * la plus récente de chaque instrument).
 */
export function createQuoteBatcher(
  apply: (quotes: QuoteResponse[]) => void,
  delayMs: number = QUOTE_BATCH_DELAY_MS,
): { add: (quote: QuoteResponse) => void; cancel: () => void } {
  let pending: QuoteResponse[] = [];
  let timer: ReturnType<typeof setTimeout> | undefined;

  function flush(): void {
    timer = undefined;
    const quotes = pending;
    pending = [];
    apply(quotes);
  }

  return {
    add(quote) {
      pending.push(quote);
      timer ??= setTimeout(flush, delayMs);
    },
    cancel() {
      if (timer !== undefined) {
        clearTimeout(timer);
        timer = undefined;
      }
      pending = [];
    },
  };
}
