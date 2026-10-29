import { m, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";

import { DURATION, EASE, REDUCED_FADE, RISE_DISTANCE } from "./motion-tokens";

interface RevealProps {
  children: ReactNode;
  /** Retard en secondes : pour faire suivre deux blocs sans cascade. */
  delay?: number;
  className?: string;
  /** À son entrée dans l'écran plutôt qu'au chargement (contenu sous la ligne de flottaison). */
  isOnView?: boolean;
}

/**
 * Apparition d'un bloc : un fondu et une montée de 8 px, sans changer la place qu'il occupe (aucun
 * décalage de mise en page), au chargement ou à son entrée dans l'écran. Avec moins d'animations,
 * un fondu court seulement.
 */
export function Reveal({ children, delay = 0, className, isOnView = false }: RevealProps) {
  const isReduced = useReducedMotion() === true;
  const shown = { opacity: 1, y: 0 };
  const trigger = isOnView
    ? { whileInView: shown, viewport: { once: true, amount: 0.2 } }
    : { animate: shown };
  return (
    <m.div
      className={className}
      initial={{ opacity: 0, y: isReduced ? 0 : RISE_DISTANCE }}
      {...trigger}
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
