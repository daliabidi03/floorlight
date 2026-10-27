import { ApiError } from "./http-client";

const MAX_RETRIES = 1;

/**
 * Nouvelle tentative d'une lecture en échec (TanStack Query). Une erreur 4xx (introuvable,
 * interdit, invalide) donnerait la même réponse au second essai : seules les pannes (réseau coupé,
 * 5xx) sont réessayées, une seule fois.
 */
export function shouldRetry(failureCount: number, error: unknown): boolean {
  const isClientError = error instanceof ApiError && error.status >= 400 && error.status < 500;
  return !isClientError && failureCount < MAX_RETRIES;
}
