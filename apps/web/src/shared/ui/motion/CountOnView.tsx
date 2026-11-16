import {
  animate,
  m,
  useInView,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from "motion/react";
import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";

import { DURATION, EASE } from "./motion-tokens";

/** La part du bas de l'écran à atteindre avant de compter : le chiffre est vraiment en vue. */
const VIEW_MARGIN = "0px 0px -10% 0px";

type Phase = "still" | "waiting" | "counting";

interface CountOnViewProps {
  /** La valeur exacte, telle que l'API la donne. */
  target: number;
  /** L'écriture d'une valeur pendant le comptage (montant, pourcentage…). */
  format: (value: number) => string;
  /** L'affichage final, celui de la page (décimales adoucies, unité) : rendu tel quel au repos. */
  children: ReactNode;
}

/**
 * Un chiffre qui compte jusqu'à sa valeur quand il entre en vue (EXT-109). Seulement s'il commence
 * sous le premier écran : un chiffre visible à l'ouverture ne bouge jamais. Pendant le comptage,
 * les lecteurs d'écran ne lisent que la valeur finale ; à la fin, l'affichage final de la page
 * revient. Avec moins d'animations, aucun comptage.
 */
export function CountOnView({ target, format, children }: CountOnViewProps) {
  const element = useRef<HTMLSpanElement>(null);
  const isReduced = useReducedMotion() === true;
  const [phase, setPhase] = useState<Phase>("still");
  const isInView = useInView(element, { once: true, margin: VIEW_MARGIN });
  const numeric = useMotionValue(0);
  const shown = useTransform(numeric, (latest) => format(latest));

  // Décidé avant le premier affichage : sous le premier écran, il attend à zéro
  const isWaiting = useRef(false);
  useLayoutEffect(() => {
    const box = element.current?.getBoundingClientRect();
    if (!isReduced && box !== undefined && box.top >= window.innerHeight) {
      isWaiting.current = true;
      setPhase("waiting");
    }
  }, [isReduced]);

  // Le comptage part une fois, à l'entrée en vue ; changer de phase ne l'arrête pas
  useEffect(() => {
    if (!isInView || !isWaiting.current) {
      return undefined;
    }
    isWaiting.current = false;
    setPhase("counting");
    const controls = animate(numeric, target, {
      duration: DURATION.ample,
      ease: [...EASE.emphasized],
      onComplete: () => {
        setPhase("still");
      },
    });
    return () => {
      controls.stop();
    };
  }, [isInView, numeric, target]);

  return (
    <span ref={element} data-count-on-view={phase}>
      {phase === "still" ? (
        children
      ) : (
        <>
          <m.span aria-hidden="true">{phase === "waiting" ? format(0) : shown}</m.span>
          <span className="sr-only">{format(target)}</span>
        </>
      )}
    </span>
  );
}
