import { domAnimation, LazyMotion, MotionConfig } from "motion/react";
import type { ReactNode } from "react";

import { DURATION, EASE } from "./motion-tokens";

/**
 * Un seul système de mouvement pour toute l'application (docs/02 §8 bis) : Motion chargé dans sa
 * version légère (`m`, sans glisser ni mise en page automatique), courbe et durée par défaut lues
 * dans les tokens, et préférence de l'utilisateur respectée (prefers-reduced-motion : plus aucun
 * déplacement, les fondus seuls restent, raccourcis).
 */
export function MotionProvider({ children }: { children: ReactNode }) {
  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig
        reducedMotion="user"
        transition={{ duration: DURATION.standard, ease: [...EASE.standard] }}
      >
        {children}
      </MotionConfig>
    </LazyMotion>
  );
}
