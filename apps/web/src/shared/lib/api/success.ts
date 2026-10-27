/** Réponses réussies (2xx) d'une opération générée par orval. */
export type SuccessOf<Response> = Extract<Response, { status: 200 | 201 | 202 | 204 }>;

/**
 * Restreint le type d'une réponse générée à ses cas de succès. httpClient lève déjà ApiError pour
 * tout statut ≥ 400 : cette vérification ne fait que l'expliquer à TypeScript.
 */
export function successOf<Response extends { status: number }>(
  response: Response,
): SuccessOf<Response> {
  if (response.status < 200 || response.status >= 300) {
    throw new Error(`Réponse inattendue (HTTP ${String(response.status)})`);
  }
  return response as SuccessOf<Response>;
}
