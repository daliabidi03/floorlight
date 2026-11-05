import { useEffect } from "react";

import { graphicsRenderer } from "./graphics-renderer";
import { whenPageIsIdle } from "./when-page-is-idle";

/** Sous cette largeur, le verre n'a déjà plus de flou : le test WebGL ne servirait à rien. */
const LARGE_SCREEN_QUERY = "(min-width: 1024px)";

/** Vrai sur grand écran sans carte graphique : ni vidéo ni animation continue. Après le repos. */
export function isRenderingLight(): boolean {
  return window.matchMedia(LARGE_SCREEN_QUERY).matches && graphicsRenderer() !== "hardware";
}

/**
 * Marque la page quand aucune carte graphique ne dessine : global.css retire alors le flou et les
 * animations continues, qui occuperaient le processeur (ADR-030). Le test attend le repos de la
 * page et ne tourne pas sur téléphone, où il retarderait l'affichage pour rien.
 */
export function useLightRenderingMark(): void {
  useEffect(() => {
    if (!window.matchMedia(LARGE_SCREEN_QUERY).matches) {
      return undefined;
    }
    return whenPageIsIdle(() => {
      if (isRenderingLight()) {
        document.documentElement.dataset.rendering = "light";
      }
    });
  }, []);
}
