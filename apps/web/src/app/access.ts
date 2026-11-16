/**
 * Ce qu'un écran ou une action demande (EXT-121, ADR-086) : une permission, ou l'une de plusieurs
 * (« Mes analyses » s'ouvre avec n'importe quelle permission d'analyse ; l'Arène, à qui concourt
 * comme au formateur qui gère les concours). Absente : tout compte connecté. Le serveur vérifie la
 * même règle sur chaque appel ; l'interface ne fait que masquer.
 */
export type Access = string | readonly string[];

/** Vrai si les permissions de la personne ouvrent cet accès. */
export function canAccess(
  access: Access | undefined,
  hasPermission: (permission: string) => boolean,
): boolean {
  if (access === undefined) {
    return true;
  }
  return typeof access === "string" ? hasPermission(access) : access.some(hasPermission);
}
