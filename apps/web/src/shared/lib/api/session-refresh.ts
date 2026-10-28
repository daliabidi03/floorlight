import { hasSessionHint } from "../session-hint";
import { useSessionStore } from "../session-store";

/**
 * Renouvellement du jeton d'accès grâce au cookie HttpOnly (rotation, ADR-005 §1).
 *
 * Un seul renouvellement à la fois : dans l'onglet (plusieurs requêtes qui reçoivent 401 en même
 * temps attendent le même renouvellement) et entre onglets (verrou Web Locks). Sans ce verrou, deux
 * onglets présenteraient le même cookie : le serveur y verrait une réutilisation et fermerait la
 * session par sécurité.
 */

export const REFRESH_URL = "/api/v1/auth/refresh";
const LOCK_NAME = "floorlight-session-refresh";

let pendingRefresh: Promise<string | null> | null = null;

/** Nouveau jeton d'accès, ou null si la session n'existe plus (l'utilisateur doit se reconnecter). */
export function refreshAccessToken(): Promise<string | null> {
  pendingRefresh ??= runExclusively(requestNewAccessToken).finally(() => {
    pendingRefresh = null;
  });
  return pendingRefresh;
}

function runExclusively<T>(task: () => Promise<T>): Promise<T> {
  if (typeof navigator !== "undefined" && "locks" in navigator) {
    return navigator.locks.request(LOCK_NAME, task);
  }
  return task();
}

function isAccessTokenBody(body: unknown): body is { accessToken: string } {
  return (
    typeof body === "object" &&
    body !== null &&
    "accessToken" in body &&
    typeof body.accessToken === "string"
  );
}

async function requestNewAccessToken(): Promise<string | null> {
  const { startSession, endSession, suspendSession } = useSessionStore.getState();
  if (!hasSessionHint()) {
    // Jamais connecté dans ce navigateur (ou déconnecté) : inutile de demander au serveur.
    endSession();
    return null;
  }
  try {
    const response = await fetch(REFRESH_URL, {
      method: "POST",
      credentials: "include",
      headers: { Accept: "application/json" },
    });
    const body: unknown = response.ok ? await response.json() : null;
    if (!isAccessTokenBody(body)) {
      endSession();
      return null;
    }
    startSession(body.accessToken);
    return body.accessToken;
  } catch {
    // Aucune réponse (plateforme injoignable, requête interrompue par un rechargement) : sans
    // jeton, l'utilisateur est déconnecté pour l'instant, mais sa session existe peut-être encore.
    // L'indice reste : le prochain chargement la redemandera au lieu d'imposer une reconnexion.
    suspendSession();
    return null;
  }
}
