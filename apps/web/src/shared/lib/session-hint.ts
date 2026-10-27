/**
 * Indice « une session a été ouverte dans ce navigateur ». Le cookie de rafraîchissement est
 * HttpOnly : JavaScript ne peut pas savoir s'il existe. Sans cet indice, chaque visite d'une page
 * publique appellerait /api/v1/auth/refresh pour rien (réponse 401) et consommerait le quota de
 * requêtes d'authentification de l'adresse IP (ADR-005 §6).
 *
 * L'indice ne contient rien de secret ; s'il manque à tort, l'utilisateur se reconnecte simplement.
 */

const HINT_KEY = "floorlight.session";

export function rememberSessionHint(): void {
  try {
    localStorage.setItem(HINT_KEY, "1");
  } catch {
    // Stockage indisponible (navigation privée stricte) : la session restera en mémoire seulement.
    return;
  }
}

export function forgetSessionHint(): void {
  try {
    localStorage.removeItem(HINT_KEY);
  } catch {
    // Stockage indisponible : il n'y a donc rien à effacer.
    return;
  }
}

/** Vrai si une session a pu être ouverte ; en cas de doute (stockage indisponible), on vérifie. */
export function hasSessionHint(): boolean {
  try {
    return localStorage.getItem(HINT_KEY) !== null;
  } catch {
    return true;
  }
}
