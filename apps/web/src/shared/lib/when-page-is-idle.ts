/** Au-delà, la tâche part quand même : une page jamais « au repos » ne la prive pas d'affichage. */
const IDLE_TIMEOUT_MS = 3_000;
/** Safari ne connaît pas `requestIdleCallback` : un court délai le remplace. */
const FALLBACK_DELAY_MS = 200;
const canWaitForIdle = (): boolean => "requestIdleCallback" in globalThis;

/**
 * Lance une tâche coûteuse quand la page est chargée et que le navigateur est au repos : le premier
 * affichage n'attend jamais un effet visuel (mesure Lighthouse sur téléphone, 04/11/2026). Rend de
 * quoi annuler, si l'écran est quitté avant.
 */
export function whenPageIsIdle(task: () => void): () => void {
  let idleHandle: number | null = null;
  let isCancelled = false;
  function schedule() {
    if (isCancelled) {
      return;
    }
    if (canWaitForIdle()) {
      idleHandle = window.requestIdleCallback(task, { timeout: IDLE_TIMEOUT_MS });
      return;
    }
    idleHandle = window.setTimeout(task, FALLBACK_DELAY_MS);
  }
  if (document.readyState === "complete") {
    schedule();
  } else {
    window.addEventListener("load", schedule, { once: true });
  }
  return () => {
    isCancelled = true;
    window.removeEventListener("load", schedule);
    if (idleHandle !== null) {
      if (canWaitForIdle()) {
        window.cancelIdleCallback(idleHandle);
      } else {
        window.clearTimeout(idleHandle);
      }
    }
  };
}
