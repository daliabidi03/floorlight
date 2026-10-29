import { type RefObject, useEffect } from "react";

/** Part visible d'un lien à partir de laquelle il reste cliquable (marge des demi-pixels). */
const FULLY_VISIBLE_RATIO = 0.98;

/**
 * Seuls les liens entièrement visibles dans une zone qui défile restent cliquables et atteignables
 * au clavier. Un lien à moitié sorti serait une cible trop petite, ou sa boîte, rognée à l'écran,
 * recouvrirait le menu voisin (WCAG 2.5.8, ADR-013 D12). Les autres reçoivent `inert` : toujours
 * visibles, mais ni cliquables ni focalisables, le temps de rentrer ou de sortir.
 *
 * @param itemsKey change quand les liens de la zone changent : ils sont alors tous observés à nouveau
 */
export function useOnlyFullyVisibleLinks(
  container: RefObject<HTMLElement | null>,
  itemsKey: string,
): void {
  useEffect(() => {
    const root = container.current;
    if (root === null || typeof IntersectionObserver === "undefined") {
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          entry.target.toggleAttribute("inert", entry.intersectionRatio < FULLY_VISIBLE_RATIO);
        }
      },
      { root, threshold: [FULLY_VISIBLE_RATIO] },
    );
    for (const link of root.querySelectorAll("a")) {
      observer.observe(link);
    }
    return () => {
      observer.disconnect();
    };
  }, [container, itemsKey]);
}
