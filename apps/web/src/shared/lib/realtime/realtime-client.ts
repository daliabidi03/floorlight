import type { Client, IMessage, StompSubscription } from "@stomp/stompjs";

import { refreshAccessToken } from "../api/session-refresh";
import { useSessionStore } from "../session-store";
import { accessTokenExpiresAt } from "./access-token-expiry";
import { setRealtimeStatus } from "./realtime-status-store";

/**
 * Connexion temps réel unique de l'interface (WebSocket STOMP vers core-api, via le gateway,
 * ADR-002 D4). Le jeton d'accès part dans la trame CONNECT, jamais dans l'URL.
 *
 * - Reconnexion automatique après une coupure, avec réabonnement à toutes les destinations.
 * - Le serveur ferme la connexion quand le jeton expire : on se reconnecte un peu avant, avec un
 *   jeton renouvelé (le même renouvellement unique que les appels REST).
 * - La bibliothèque STOMP n'est téléchargée qu'à l'ouverture d'une session : un visiteur des pages
 *   publiques ne la charge pas (performance de l'accueil, refonte 2 étape 2f).
 */

type Listener = (body: string) => void;

const RECONNECT_DELAY_MS = 2_000;
const HEARTBEAT_MS = 10_000;
/** Marge avant l'expiration du jeton : renouvelé avant de (re)connecter, reconnecté avant la fin. */
const TOKEN_RENEWAL_MARGIN_MS = 30_000;

const listeners = new Map<string, Set<Listener>>();
const subscriptions = new Map<string, StompSubscription>();
let client: Client | null = null;
/** Chargement de la bibliothèque en cours, et la connexion toujours souhaitée à son arrivée. */
let starting: Promise<void> | null = null;
let isWanted = false;
let renewalTimer: ReturnType<typeof setTimeout> | null = null;

function brokerUrl(): string {
  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${protocol}//${window.location.host}/ws`;
}

async function freshAccessToken(): Promise<string | null> {
  const token = useSessionStore.getState().accessToken;
  const expiresAt = token === null ? null : accessTokenExpiresAt(token);
  if (token !== null && expiresAt !== null && expiresAt - Date.now() > TOKEN_RENEWAL_MARGIN_MS) {
    return token;
  }
  return refreshAccessToken();
}

function subscribeOnServer(stomp: Client, destination: string): void {
  if (stomp.webSocket?.readyState !== WebSocket.OPEN || subscriptions.has(destination)) {
    return;
  }
  const subscription = stomp.subscribe(destination, (message: IMessage) => {
    for (const listener of listeners.get(destination) ?? []) {
      listener(message.body);
    }
  });
  subscriptions.set(destination, subscription);
}

/** Reconnexion prévue juste avant l'expiration du jeton : aucune coupure visible. */
function scheduleRenewal(token: string): void {
  if (renewalTimer !== null) {
    clearTimeout(renewalTimer);
  }
  const expiresAt = accessTokenExpiresAt(token);
  if (expiresAt === null) {
    return;
  }
  const delay = Math.max(0, expiresAt - Date.now() - TOKEN_RENEWAL_MARGIN_MS);
  renewalTimer = setTimeout(() => {
    client?.forceDisconnect();
  }, delay);
}

async function createClient(): Promise<Client> {
  const { Client: StompClient } = await import("@stomp/stompjs");
  let connectedWith: string | null = null;
  const stomp = new StompClient({
    brokerURL: brokerUrl(),
    reconnectDelay: RECONNECT_DELAY_MS,
    heartbeatIncoming: HEARTBEAT_MS,
    heartbeatOutgoing: HEARTBEAT_MS,
    beforeConnect: async () => {
      setRealtimeStatus("connecting");
      const token = await freshAccessToken();
      if (token === null) {
        // Session terminée : la page de connexion prendra le relais, inutile d'insister.
        await stomp.deactivate();
        return;
      }
      connectedWith = token;
      stomp.connectHeaders = { Authorization: `Bearer ${token}` };
    },
    onConnect: () => {
      setRealtimeStatus("connected");
      subscriptions.clear();
      for (const destination of listeners.keys()) {
        subscribeOnServer(stomp, destination);
      }
      if (connectedWith !== null) {
        scheduleRenewal(connectedWith);
      }
    },
    onWebSocketClose: () => {
      subscriptions.clear();
      setRealtimeStatus(stomp.active ? "disconnected" : "idle");
    },
  });
  return stomp;
}

/** Ouvre la connexion (une seule pour toute l'interface). */
export function startRealtime(): void {
  isWanted = true;
  if (client !== null || starting !== null) {
    return;
  }
  starting = createClient().then((created) => {
    starting = null;
    // Une déconnexion pendant le chargement : la connexion n'est plus souhaitée
    if (isWanted && client === null) {
      client = created;
      client.activate();
    }
  });
}

/** Ferme la connexion (déconnexion de l'utilisateur). */
export function stopRealtime(): void {
  isWanted = false;
  if (renewalTimer !== null) {
    clearTimeout(renewalTimer);
    renewalTimer = null;
  }
  const closing = client;
  client = null;
  subscriptions.clear();
  setRealtimeStatus("idle");
  void closing?.deactivate();
}

/**
 * S'abonne à une destination STOMP (ex. /topic/quotes/KO). Plusieurs écrans peuvent écouter la même
 * destination : un seul abonnement est ouvert sur le serveur. Renvoie la fonction de désabonnement.
 */
export function subscribeRealtime(destination: string, listener: Listener): () => void {
  const destinationListeners = listeners.get(destination) ?? new Set<Listener>();
  destinationListeners.add(listener);
  listeners.set(destination, destinationListeners);
  if (client?.connected === true) {
    subscribeOnServer(client, destination);
  }
  return () => {
    destinationListeners.delete(listener);
    if (destinationListeners.size > 0) {
      return;
    }
    listeners.delete(destination);
    // STOMP reste connecté jusqu’à son événement de fermeture. Le transport peut déjà être fermé.
    if (client?.webSocket?.readyState === WebSocket.OPEN) {
      subscriptions.get(destination)?.unsubscribe();
    }
    subscriptions.delete(destination);
  };
}
