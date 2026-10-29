import { m, useScroll } from "motion/react";

/**
 * Barre de lecture de la page d'accueil (ADR-015) : un trait ambré, en haut de l'écran, qui suit
 * le défilement. Décorative : la colonne des chapitres dit la même chose en mots.
 */
export function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  return (
    <m.div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-30 h-0.5 origin-left bg-accent"
      style={{ scaleX: scrollYProgress }}
    />
  );
}
