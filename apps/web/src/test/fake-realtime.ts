/**
 * Faux client temps réel des tests (jsdom n'a pas de serveur STOMP) : même interface que
 * shared/lib/realtime/realtime-client.ts ; `emitRealtime` y pousse un message comme le serveur.
 */
type Listener = (body: string) => void;

const listeners = new Map<string, Set<Listener>>();

export function startRealtime(): void {
  // Rien à ouvrir : les messages arrivent par emitRealtime
}

export function stopRealtime(): void {
  listeners.clear();
}

export function subscribeRealtime(destination: string, listener: Listener): () => void {
  const destinationListeners = listeners.get(destination) ?? new Set<Listener>();
  destinationListeners.add(listener);
  listeners.set(destination, destinationListeners);
  return () => {
    destinationListeners.delete(listener);
  };
}

/** Pousse un message JSON sur une destination, comme le serveur. */
export function emitRealtime(destination: string, message: unknown): void {
  for (const listener of listeners.get(destination) ?? []) {
    listener(JSON.stringify(message));
  }
}

export function resetFakeRealtime(): void {
  listeners.clear();
}
