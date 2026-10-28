import { ApiError } from "./http-client";

const MAX_RETRIES = 1;

const TOO_MANY_REQUESTS = 429;
/**
 * Après un 429 : le quota par utilisateur se remplit de 20 requêtes par seconde (ADR-005 §6). Trois
 * essais espacés de 1, 2 puis 3 s : plusieurs onglets du même compte peuvent épuiser la rafale.
 */
const RATE_LIMIT_PAUSE_MS = 1_000;
const MAX_RATE_LIMIT_RETRIES = 3;
/** Après une panne : délai par défaut de TanStack Query (1 s, doublé à chaque essai, 30 s au plus). */
const BASE_DELAY_MS = 1_000;
const MAX_DELAY_MS = 30_000;

function isRateLimited(error: unknown): boolean {
  return error instanceof ApiError && error.status === TOO_MANY_REQUESTS;
}

/**
 * Nouvelle tentative d'une lecture en échec (TanStack Query). Une erreur 4xx (introuvable,
 * interdit, invalide) donnerait la même réponse au second essai, sauf 429 : le quota se remplit
 * en un instant. Les pannes (réseau coupé, 5xx) sont réessayées une fois, un quota dépassé trois fois.
 */
export function shouldRetry(failureCount: number, error: unknown): boolean {
  if (isRateLimited(error)) {
    return failureCount < MAX_RATE_LIMIT_RETRIES;
  }
  const isClientError = error instanceof ApiError && error.status >= 400 && error.status < 500;
  return !isClientError && failureCount < MAX_RETRIES;
}

/** Attente avant la nouvelle tentative : 1, 2 puis 3 s après un 429, sinon le délai habituel. */
export function retryDelay(failureCount: number, error: unknown): number {
  if (isRateLimited(error)) {
    return RATE_LIMIT_PAUSE_MS * (failureCount + 1);
  }
  return Math.min(BASE_DELAY_MS * 2 ** failureCount, MAX_DELAY_MS);
}
