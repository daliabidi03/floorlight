/**
 * L'adresse de la page, envoyée au début d'une connexion chez un fournisseur (ADR-075) : le retour
 * se fait sur la même adresse (le site local ou son tunnel) si le serveur la permet. Un tunnel de
 * développement réécrit l'en-tête Origin du navigateur ; celui-ci passe tel quel.
 */
export function pageOriginHeaders(): { "X-Floorlight-Page-Origin": string } {
  return { "X-Floorlight-Page-Origin": window.location.origin };
}
