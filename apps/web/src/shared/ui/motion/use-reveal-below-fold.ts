import { type RefObject, useLayoutEffect } from "react";

/** La part du bas de l'écran à atteindre avant l'apparition : la section est vraiment en vue. */
const REVEAL_MARGIN = "0px 0px -10% 0px";
const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

/**
 * Apparition section par section (EXT-109) : une section qui commence sous le premier écran monte
 * de 16 px en apparaissant quand elle entre en vue (`data-reveal`, transitions dans global.css).
 * Ce qui est à l'écran à l'ouverture ne bouge jamais, même une image : la décision est prise
 * avant le premier affichage. Un observateur d'intersection, pas un gestionnaire de défilement ;
 * avec moins d'animations, ou à l'impression, tout reste visible et immobile.
 */
export function useRevealBelowFold(ref: RefObject<HTMLElement | null>): void {
  useLayoutEffect(() => {
    const element = ref.current;
    if (
      element === null ||
      typeof IntersectionObserver === "undefined" ||
      window.matchMedia(REDUCED_MOTION).matches ||
      element.getBoundingClientRect().top < window.innerHeight
    ) {
      return;
    }
    element.dataset.reveal = "pending";
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          element.dataset.reveal = "shown";
          observer.disconnect();
        }
      },
      { rootMargin: REVEAL_MARGIN },
    );
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, [ref]);
}
