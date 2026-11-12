import { useLayoutEffect } from "react";

import { REVEAL_THRESHOLD } from "../utils/choreography";

/** Ce qui apparaît : un bloc (`data-rev`) ou un texte découpé en mots (`data-words`). */
const REVEALED = "[data-rev]:not([data-in]), [data-words]:not([data-in])";
/** Posé sur <html> : les styles d'apparition ne valent que sur l'accueil (ADR-063 D2). */
const CHOREOGRAPHY_MARK = "data-choreography";

/**
 * Le seul IntersectionObserver de l'accueil (ADR-063 D2), au seuil de 0,12 : chaque élément marqué
 * de la page, barre et pied de page compris, reçoit `data-in` en entrant dans l'écran, une fois.
 * Posé avant le premier affichage : rien ne clignote. Avec moins d'animations, rien n'est caché.
 */
export function useRevealObserver(isEnabled: boolean) {
  useLayoutEffect(() => {
    if (!isEnabled || typeof IntersectionObserver === "undefined") {
      return undefined;
    }
    const html = document.documentElement;
    html.setAttribute(CHOREOGRAPHY_MARK, "");
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.setAttribute("data-in", "");
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: REVEAL_THRESHOLD },
    );
    for (const element of document.querySelectorAll(REVEALED)) {
      observer.observe(element);
    }
    return () => {
      observer.disconnect();
      html.removeAttribute(CHOREOGRAPHY_MARK);
    };
  }, [isEnabled]);
}
