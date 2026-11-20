import { useLayoutEffect, useSyncExternalStore } from "react";

/**
 * Deux espaces, chacun avec son thème fixe (EXT-88, ADR-064) : la partie publique en clair, dans le
 * registre de l'accueil ; l'application connectée en sombre. Aucun bouton de thème.
 *
 * `public/space-init.js` pose l'espace avant le premier affichage d'après l'adresse ; le cadre de
 * la page le confirme ensuite (`useSpace`).
 */
export type Space = "public" | "app";
export type Theme = "dark" | "light";

export const SPACE_THEMES: Record<Space, Theme> = { public: "light", app: "dark" };

/** Reporte l'espace et son thème sur <html> : les tokens CSS changent avec lui. */
export function applySpace(space: Space, root: HTMLElement = document.documentElement): void {
  root.dataset.space = space;
  root.dataset.theme = SPACE_THEMES[space];
}

/** Le cadre d'une page déclare son espace, avant que le navigateur ne la dessine. */
export function useSpace(space: Space): void {
  useLayoutEffect(() => {
    applySpace(space);
  }, [space]);
}

function readTheme(): Theme {
  return document.documentElement.dataset.theme === "light" ? "light" : "dark";
}

function subscribeToTheme(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributeFilter: ["data-theme"] });
  return () => {
    observer.disconnect();
  };
}

/** Le thème de l'espace affiché, pour ce qui se dessine hors du CSS (graphiques, planète). */
export function useSpaceTheme(): Theme {
  return useSyncExternalStore(subscribeToTheme, readTheme);
}

/** Le design de l'application connectée (EXT-191, ADR-096 D1), posé sur la coque seulement. */
export const TERMINAL_SHELL = "terminal";

/**
 * La coque de l'application pose `data-shell="terminal"` sur <body> tant qu'elle est montée : les
 * fenêtres et bulles rendues dans un portail, hors de la coque, prennent ainsi ses tokens. Retiré en
 * partant : une page publique ouverte ensuite n'en garde rien.
 */
export function useTerminalShell(): void {
  useLayoutEffect(() => {
    document.body.dataset.shell = TERMINAL_SHELL;
    return () => {
      delete document.body.dataset.shell;
    };
  }, []);
}
