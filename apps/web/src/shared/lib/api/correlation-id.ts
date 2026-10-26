/** En-tête posé par le gateway sur chaque réponse ; affiché dans les messages d'erreur pour le support. */
export const CORRELATION_ID_HEADER = "X-Correlation-Id";

export function readCorrelationId(headers: Headers): string | null {
  return headers.get(CORRELATION_ID_HEADER);
}
