import { useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";

/**
 * Une cotation de démonstration toutes les 300 ms, la durée du flash d'un prix : la trajectoire se
 * dessine en 36 secondes, chaque prix lisible avant le suivant.
 */
const ARRIVAL_MS = 300;

/**
 * Arrivée des points de la trajectoire (chapitre « Le prix ») : un point de plus à chaque pas,
 * comme des cotations, seulement pendant que le chapitre est à l'écran. La première trajectoire
 * arrive point par point ; un nouveau tirage est montré entier (il se transforme depuis l'ancien).
 * Avec moins d'animations, la trajectoire est entière dès le départ.
 */
export function usePriceArrival(
  total: number,
  isVisible: boolean,
): { arrived: number; complete: () => void } {
  const isReduced = useReducedMotion() === true;
  const [arrived, setArrived] = useState(1);
  const isComplete = isReduced || arrived >= total;

  useEffect(() => {
    if (isComplete || !isVisible) {
      return undefined;
    }
    const timer = setInterval(() => {
      setArrived((count) => count + 1);
    }, ARRIVAL_MS);
    return () => {
      clearInterval(timer);
    };
  }, [isComplete, isVisible]);

  return {
    arrived: isComplete ? total : arrived,
    complete: () => {
      setArrived(total);
    },
  };
}
