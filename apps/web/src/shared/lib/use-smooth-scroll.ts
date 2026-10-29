import "lenis/dist/lenis.css";

import Lenis from "lenis";
import { useReducedMotion } from "motion/react";
import { useEffect } from "react";

/**
 * Défilement doux des pages publiques (ADR-015 D7, Lenis) : la molette et le pavé tactile glissent
 * au lieu de sauter. Le clavier, la barre de défilement et les liens vers une ancre restent ceux du
 * navigateur : un lien « Aller au contenu » ou un chapitre du sommaire y déplace aussi le focus.
 * Avec moins d'animations, rien n'est changé.
 */
export function useSmoothScroll(): void {
  const isReduced = useReducedMotion() === true;
  useEffect(() => {
    if (isReduced) {
      return undefined;
    }
    const lenis = new Lenis({ autoRaf: true });
    return () => {
      lenis.destroy();
    };
  }, [isReduced]);
}
