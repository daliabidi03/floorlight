import { safeRedirectPath } from "./schemas";

const STORAGE_KEY = "floorlight.social-redirection";

/**
 * L'écran demandé avant de partir chez le fournisseur, retrouvé au retour. Gardé pour l'onglet
 * seulement ; si le navigateur refuse le stockage, le retour mène au tableau de bord.
 */
export function rememberSocialRedirection(path: string): void {
  try {
    window.sessionStorage.setItem(STORAGE_KEY, path);
  } catch {
    // Stockage refusé (navigation privée stricte) : le tableau de bord servira de destination
    return;
  }
}

/** L'écran à ouvrir après la connexion, lu une seule fois puis oublié. */
export function takeSocialRedirection(): string {
  try {
    const path = window.sessionStorage.getItem(STORAGE_KEY);
    window.sessionStorage.removeItem(STORAGE_KEY);
    return safeRedirectPath(path);
  } catch {
    return safeRedirectPath(null);
  }
}
