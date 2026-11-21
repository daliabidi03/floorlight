/**
 * Le rythme des logos de la liste des instruments (EXT-226, ADR-101 D3). Les images sont servies
 * sans jeton : le gateway les compte dans le quota de l'adresse IP (20 par seconde, rafale de 80,
 * ADR-005), que le bandeau des cotations entame déjà (une soixantaine de logos). Faire défiler
 * 1 000 lignes en demandait des centaines d'un coup : des 429, et des monogrammes à la place des
 * logos. Ici, 10 logos partent tout de suite, puis 8 par seconde ; une ligne sortie de l'écran avant
 * son tour abandonne sa place, et un logo déjà chargé (cache du navigateur) passe sans attendre.
 */
export const LOGO_BURST = 10;
export const LOGOS_PER_SECOND = 8;
const RELEASE_INTERVAL_MS = 1000 / LOGOS_PER_SECOND;

interface Waiting {
  url: string;
  grant: () => void;
}

/** Un seau de jetons : il se remplit de 8 par seconde, jusqu'à 10. */
export function createLogoPacer(now: () => number = () => Date.now()) {
  const loaded = new Set<string>();
  const waiting: Waiting[] = [];
  let tokens = LOGO_BURST;
  let lastRefill = now();
  let timer: ReturnType<typeof setInterval> | null = null;

  const refill = () => {
    const elapsed = now() - lastRefill;
    const earned = Math.floor(elapsed / RELEASE_INTERVAL_MS);
    if (earned > 0) {
      tokens = Math.min(LOGO_BURST, tokens + earned);
      lastRefill += earned * RELEASE_INTERVAL_MS;
    }
  };
  const drain = () => {
    refill();
    while (tokens >= 1 && waiting.length > 0) {
      const next = waiting.shift();
      if (next !== undefined) {
        tokens -= 1;
        loaded.add(next.url);
        next.grant();
      }
    }
    if (waiting.length === 0 && timer !== null) {
      clearInterval(timer);
      timer = null;
    }
  };

  /** Demande le tour d'un logo ; renvoie de quoi y renoncer (ligne sortie de l'écran). */
  const request = (url: string, grant: () => void): (() => void) => {
    refill();
    if (loaded.has(url) || (waiting.length === 0 && tokens >= 1)) {
      if (!loaded.has(url)) {
        tokens -= 1;
        loaded.add(url);
      }
      grant();
      return () => undefined;
    }
    const entry = { url, grant };
    waiting.push(entry);
    timer ??= setInterval(drain, RELEASE_INTERVAL_MS);
    return () => {
      const index = waiting.indexOf(entry);
      if (index >= 0) {
        waiting.splice(index, 1);
      }
    };
  };
  return { request, hasLoaded: (url: string) => loaded.has(url) };
}

/** Le seau partagé par toutes les listes d'instruments de l'onglet. */
export const logoPacer = createLogoPacer();
