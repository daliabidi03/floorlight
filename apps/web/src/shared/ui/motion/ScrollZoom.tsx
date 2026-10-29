import { m, useReducedMotion, useScroll, useTransform } from "motion/react";
import { type ReactNode, useRef } from "react";

/** Échelle de départ : l'élément arrive un peu en retrait, puis prend toute sa place. */
const START_SCALE = 0.92;

/**
 * Zoom au défilement (ADR-015) : l'élément grandit de 92 % à 100 % pendant qu'il monte du bas de
 * l'écran jusqu'au milieu. Une transformation seulement : sa place dans la page ne change jamais.
 * Avec moins d'animations, il est à sa taille dès le départ.
 */
export function ScrollZoom({ children, className }: { children: ReactNode; className?: string }) {
  const isReduced = useReducedMotion() === true;
  const element = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: element,
    offset: ["start end", "center center"],
  });
  const scale = useTransform(scrollYProgress, [0, 1], [START_SCALE, 1]);
  return (
    <m.div ref={element} className={className} style={isReduced ? undefined : { scale }}>
      {children}
    </m.div>
  );
}
