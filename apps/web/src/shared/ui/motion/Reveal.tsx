import { m, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";

import { DURATION, EASE, REDUCED_FADE, RISE_DISTANCE } from "./motion-tokens";

interface RevealProps {
  children: ReactNode;
  /** Retard en secondes : pour faire suivre deux blocs sans cascade. */
  delay?: number;
  className?: string;
}

/**
 * Apparition d'un bloc : un fondu et une montée de 8 px, sans changer la place qu'il occupe (aucun
 * décalage de mise en page). Avec moins d'animations, un fondu court seulement.
 */
export function Reveal({ children, delay = 0, className }: RevealProps) {
  const isReduced = useReducedMotion() === true;
  return (
    <m.div
      className={className}
      initial={{ opacity: 0, y: isReduced ? 0 : RISE_DISTANCE }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: isReduced ? REDUCED_FADE : DURATION.standard,
        ease: [...EASE.enter],
        delay: isReduced ? 0 : delay,
      }}
    >
      {children}
    </m.div>
  );
}
