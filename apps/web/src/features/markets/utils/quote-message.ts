import type { QuoteResponse } from "@/shared/lib/api/generated/core-api";

const QUOTE_FIELDS = [
  "symbol",
  "price",
  "previousClose",
  "change",
  "changeRatio",
  "generatedAt",
  "quotedAt",
  "source",
];

/**
 * Message WebSocket /topic/quotes/<SYMBOLE> → cotation. Même forme que GET /api/v1/quotes (vérifié
 * côté serveur) ; un message incomplet est ignoré plutôt que d'afficher des données fausses.
 */
export function parseQuoteMessage(body: string): QuoteResponse | null {
  try {
    const message: unknown = JSON.parse(body);
    if (
      typeof message === "object" &&
      message !== null &&
      QUOTE_FIELDS.every((field) => field in message)
    ) {
      return message as QuoteResponse;
    }
    return null;
  } catch {
    return null;
  }
}
