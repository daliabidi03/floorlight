import { animate, m, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { useEffect } from "react";

import { DURATION, EASE } from "./motion-tokens";

interface AnimatedNumberProps {
  /** Valeur exacte, telle que l'API la donne (« 99983.14 »). */
  value: string;
  /** Écriture d'une valeur décimale : montant avec devise, pourcentage… */
  format: (value: string) => string;
  /** Décimales affichées pendant le défilement (celles de la devise). */
  decimals: number;
  /** Partir de zéro au premier affichage (en-tête du tableau de bord). */
  isCountingFromZero?: boolean;
  className?: string;
}

/**
 * Compteur numérique animé (docs/02 §8 bis) : à chaque nouvelle valeur, les chiffres défilent de
 * l'ancienne à la nouvelle en 420 ms, sans rendu React à chaque image (60 images/s). La dernière
 * image est la valeur exacte de l'API ; les lecteurs d'écran ne lisent que celle-ci. Avec moins
 * d'animations, la valeur change d'un coup.
 */
export function AnimatedNumber({
  value,
  format,
  decimals,
  isCountingFromZero = false,
  className,
}: AnimatedNumberProps) {
  const isReduced = useReducedMotion() === true;
  const numeric = useMotionValue(isCountingFromZero && !isReduced ? 0 : Number(value));
  const shown = useTransform(numeric, (latest) => format(latest.toFixed(decimals)));

  useEffect(() => {
    const target = Number(value);
    if (isReduced) {
      numeric.jump(target);
      return undefined;
    }
    const controls = animate(numeric, target, {
      duration: DURATION.ample,
      ease: [...EASE.emphasized],
    });
    return () => {
      controls.stop();
    };
  }, [value, isReduced, numeric]);

  return (
    // data-animated-number : les tests de bout en bout attendent la fin du défilement
    <span className={className} data-animated-number>
      <m.span aria-hidden="true">{shown}</m.span>
      <span className="sr-only">{format(value)}</span>
    </span>
  );
}
