/**
 * Quitter Floorlight pour la page d'un fournisseur d'identité (ADR-051 D1). Une fonction à part :
 * les tests la remplacent, le navigateur de test ne sait pas changer de site.
 */
export function leaveForProvider(authorizationUrl: string): void {
  window.location.assign(authorizationUrl);
}
