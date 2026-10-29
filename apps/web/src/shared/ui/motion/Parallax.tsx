import { m, useReducedMotion, useScroll, useTransform } from "motion/react";
import { type ReactNode, useRef } from "react";

interface ParallaxProps {
  children: ReactNode;
  /** Déplacement maximal, en pixels, de part et d'autre de sa place : petit, pour guider l'œil. */
  distance?: number;
  className?: string;
}

/**
 * Parallaxe (ADR-015) : pendant que la page défile, l'élément glisse un peu moins vite que le
 * reste, de +distance à −distance. Une transformation seulement, calculée par Motion hors de React
 * (aucun rendu à chaque image, aucun décalage). Avec moins d'animations, il reste immobile.
 */
export function Parallax({ children, distance = 32, className }: ParallaxProps) {
  const isReduced = useReducedMotion() === true;
  const element = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: element, offset: ["start end", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], [distance, -distance]);
  return (
    <m.div ref={element} className={className} style={isReduced ? undefined : { y }}>
      {children}
    </m.div>
  );
}
