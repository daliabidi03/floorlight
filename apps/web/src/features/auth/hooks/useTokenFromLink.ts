import { useState } from "react";

/**
 * Jeton d'un lien reçu par e-mail (vérification, mot de passe oublié, invitation). Il est placé après
 * « # » : le navigateur ne l'envoie jamais au serveur web, il n'apparaît donc dans aucun journal
 * (ADR-005 §2). Il est retiré de la barre d'adresse dès sa lecture.
 */
export function useTokenFromLink(): string | null {
  const [token] = useState(readAndForgetToken);
  return token;
}

function readAndForgetToken(): string | null {
  const token = new URLSearchParams(window.location.hash.slice(1)).get("token");
  if (token !== null) {
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
  }
  return token;
}
