/**
 * L'adresse de la page, envoyée avec chaque requête (ADR-075) : une connexion chez un fournisseur
 * revient sur la même adresse (le site local ou son tunnel), et les liens d'un e-mail y mènent, si
 * le serveur la permet. Un tunnel de développement réécrit l'en-tête Origin ; celui-ci passe tel quel.
 */
export function pageOriginHeaders(): { "X-Floorlight-Page-Origin": string } {
  return { "X-Floorlight-Page-Origin": window.location.origin };
}
