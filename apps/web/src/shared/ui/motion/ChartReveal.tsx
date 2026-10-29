import { m, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";

import { DURATION, EASE, REDUCED_FADE } from "./motion-tokens";

/**
 * Révélation d'un graphique (docs/02 §8 bis) : il se dessine de gauche à droite à son apparition,
 * comme le temps qui passe, en 420 ms. Sa place est réservée dès le départ (aucun décalage de mise
 * en page). Avec moins d'animations, un fondu court.
 */
export function ChartReveal({ children, className }: { children: ReactNode; className?: string }) {
  const isReduced = useReducedMotion() === true;
  return (
    <m.div
      className={className}
      initial={isReduced ? { opacity: 0 } : { clipPath: "inset(0 100% 0 0)" }}
      animate={isReduced ? { opacity: 1 } : { clipPath: "inset(0 0% 0 0)" }}
      transition={{
        duration: isReduced ? REDUCED_FADE : DURATION.ample,
        ease: [...EASE.emphasized],
      }}
    >
      {children}
    </m.div>
  );
}
