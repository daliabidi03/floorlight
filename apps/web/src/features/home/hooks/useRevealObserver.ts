import { useLayoutEffect } from "react";

import { REVEAL_THRESHOLD } from "../utils/choreography";

/** Ce qui apparaît : un bloc (`data-rev`) ou un texte découpé en mots (`data-words`). */
const REVEALED = "[data-rev]:not([data-in]), [data-words]:not([data-in])";
/** Posé sur <html> : les styles d'apparition ne valent que sur l'accueil (ADR-063 D2). */
const CHOREOGRAPHY_MARK = "data-choreography";

/** L'élément ajouté lui-même, s'il doit apparaître, et ceux qu'il contient. */
function revealedIn(node: Node): Element[] {
  if (!(node instanceof Element)) {
    return [];
  }
  const inside = [...node.querySelectorAll(REVEALED)];
  return node.matches(REVEALED) ? [node, ...inside] : inside;
}

/**
 * Le seul IntersectionObserver de l'accueil (ADR-063 D2), au seuil de 0,12 : chaque élément marqué
 * de la page, barre et pied de page compris, reçoit `data-in` en entrant dans l'écran, une fois.
 * Posé avant le premier affichage : rien ne clignote. Avec moins d'animations, rien n'est caché.
 *
 * Un élément marqué qui arrive plus tard (la suite de la page, une carte affichée quand ses données
 * arrivent, la barre quand la session est connue) est observé dès son ajout (EXT-92). Avant le
 * 13/11/2026, seuls les éléments présents à l'installation l'étaient : la carte d'un indice et les
 * six zones de « Économie », affichées après leur lecture, restaient à opacité 0.
 */
export function useRevealObserver(isEnabled: boolean) {
  useLayoutEffect(() => {
    if (
      !isEnabled ||
      typeof IntersectionObserver === "undefined" ||
      typeof MutationObserver === "undefined"
    ) {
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
    const arrivals = new MutationObserver((records) => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          for (const element of revealedIn(node)) {
            observer.observe(element);
          }
        }
      }
    });
    arrivals.observe(document.body, { childList: true, subtree: true });
    return () => {
      arrivals.disconnect();
      observer.disconnect();
      html.removeAttribute(CHOREOGRAPHY_MARK);
    };
  }, [isEnabled]);
}
