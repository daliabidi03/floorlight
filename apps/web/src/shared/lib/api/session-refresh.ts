import { hasSessionHint } from "../session-hint";
import { useSessionStore } from "../session-store";

/**
 * Renouvellement du jeton d'accès grâce au cookie HttpOnly (rotation, ADR-005 §1).
 *
 * Un seul renouvellement à la fois, y compris entre onglets :
 * - dans l'onglet, les requêtes qui reçoivent 401 en même temps attendent le même renouvellement ;
 * - entre onglets, le verrou Web Locks désigne celui qui renouvelle. Il annonce le résultat aux
 *   autres (BroadcastChannel), qui l'attendent au lieu de lancer leur propre renouvellement.
 *
 * Repli sûr : sans Web Locks, chaque onglet renouvelle de son côté ; sans BroadcastChannel, les
 * onglets renouvellent l'un après l'autre. Dans les deux cas, la fenêtre de grâce du serveur rend la
 * même paire à deux demandes rapprochées, au lieu d'y voir un vol et de fermer la session.
 */

export const REFRESH_URL = "/api/v1/auth/refresh";
const LOCK_NAME = "floorlight-session-refresh";
const CHANNEL_NAME = "floorlight-session-refresh";
/**
 * Délai laissé au résultat de l'onglet qui renouvelait, une fois le verrou rendu : son annonce part
 * avant qu'il rende le verrou, mais peut arriver juste après. Passé ce délai (onglet fermé ou
 * rechargé pendant sa requête), l'onglet renouvelle lui-même.
 */
const LATE_ANNOUNCEMENT_MS = 1_000;

/** « unreachable » : aucune réponse du serveur (plateforme injoignable, rechargement de la page). */
type RefreshOutcome =
  { kind: "renewed"; accessToken: string } | { kind: "refused" } | { kind: "unreachable" };

let pendingRefresh: Promise<string | null> | null = null;
let sharedChannel: BroadcastChannel | null | undefined;

/** Nouveau jeton d'accès, ou null si la session n'existe plus (l'utilisateur doit se reconnecter). */
export function refreshAccessToken(): Promise<string | null> {
  if (!hasSessionHint()) {
    // Jamais connecté dans ce navigateur (ou déconnecté) : inutile de demander au serveur.
    useSessionStore.getState().endSession();
    return Promise.resolve(null);
  }
  pendingRefresh ??= coordinatedRefresh()
    .then(applyOutcome)
    .finally(() => {
      pendingRefresh = null;
    });
  return pendingRefresh;
}

async function coordinatedRefresh(): Promise<RefreshOutcome> {
  if (typeof navigator === "undefined" || !("locks" in navigator)) {
    return requestRefresh();
  }
  const otherTabs = listenToOtherTabs();
  try {
    const ownOutcome: RefreshOutcome | null = await navigator.locks.request(
      LOCK_NAME,
      { ifAvailable: true },
      async (lock) => (lock === null ? null : requestRefreshAndShare()),
    );
    if (ownOutcome !== null) {
      return ownOutcome;
    }
    // Un autre onglet renouvelle : son résultat arrive avec le verrou, ou juste après. S'il n'a
    // obtenu aucune réponse du serveur, cet onglet essaie à son tour.
    return await navigator.locks.request(LOCK_NAME, async () => {
      const announced = await otherTabs.outcomeWithin(LATE_ANNOUNCEMENT_MS);
      return announced !== null && announced.kind !== "unreachable"
        ? announced
        : requestRefreshAndShare();
    });
  } finally {
    otherTabs.stop();
  }
}

function applyOutcome(outcome: RefreshOutcome): string | null {
  const { startSession, endSession, suspendSession } = useSessionStore.getState();
  switch (outcome.kind) {
    case "renewed":
      startSession(outcome.accessToken);
      return outcome.accessToken;
    case "refused":
      endSession();
      return null;
    case "unreachable":
      // Sans jeton, l'utilisateur est déconnecté pour l'instant, mais sa session existe peut-être
      // encore : l'indice reste, et le prochain chargement la redemandera.
      suspendSession();
      return null;
  }
}

function isAccessTokenBody(body: unknown): body is { accessToken: string } {
  return (
    typeof body === "object" &&
    body !== null &&
    "accessToken" in body &&
    typeof body.accessToken === "string"
  );
}

async function requestRefresh(): Promise<RefreshOutcome> {
  try {
    const response = await fetch(REFRESH_URL, {
      method: "POST",
      credentials: "include",
      headers: { Accept: "application/json" },
    });
    const body: unknown = response.ok ? await response.json() : null;
    return isAccessTokenBody(body)
      ? { kind: "renewed", accessToken: body.accessToken }
      : { kind: "refused" };
  } catch {
    return { kind: "unreachable" };
  }
}

/** Le résultat est annoncé aux autres onglets avant de rendre le verrou. */
async function requestRefreshAndShare(): Promise<RefreshOutcome> {
  const outcome = await requestRefresh();
  channel()?.postMessage(outcome);
  return outcome;
}

/** Canal ouvert une fois par onglet et gardé : un message ne se perd pas pendant son ouverture. */
function channel(): BroadcastChannel | null {
  if (sharedChannel === undefined) {
    sharedChannel =
      typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel(CHANNEL_NAME);
  }
  return sharedChannel;
}

function isSharedOutcome(data: unknown): data is RefreshOutcome {
  if (typeof data !== "object" || data === null || !("kind" in data)) {
    return false;
  }
  return (
    data.kind === "refused" ||
    data.kind === "unreachable" ||
    (data.kind === "renewed" && isAccessTokenBody(data))
  );
}

interface OtherTabsListener {
  /** Premier résultat annoncé depuis le début de l'écoute, attendu au plus `delayMs`. */
  outcomeWithin: (delayMs: number) => Promise<RefreshOutcome | null>;
  stop: () => void;
}

/** Retient le premier résultat annoncé par un autre onglet à partir de maintenant. */
function listenToOtherTabs(): OtherTabsListener {
  const otherTabs = channel();
  let resolveOutcome: (outcome: RefreshOutcome) => void = () => undefined;
  const firstOutcome = new Promise<RefreshOutcome>((resolve) => {
    resolveOutcome = resolve;
  });
  const onMessage = (event: MessageEvent<unknown>) => {
    if (isSharedOutcome(event.data)) {
      resolveOutcome(event.data);
    }
  };
  otherTabs?.addEventListener("message", onMessage);
  return {
    outcomeWithin: (delayMs) => {
      if (otherTabs === null) {
        return Promise.resolve(null);
      }
      let timer: ReturnType<typeof setTimeout> | undefined;
      const timeout = new Promise<null>((resolve) => {
        timer = setTimeout(() => {
          resolve(null);
        }, delayMs);
      });
      return Promise.race([firstOutcome, timeout]).finally(() => {
        clearTimeout(timer);
      });
    },
    stop: () => {
      otherTabs?.removeEventListener("message", onMessage);
    },
  };
}
