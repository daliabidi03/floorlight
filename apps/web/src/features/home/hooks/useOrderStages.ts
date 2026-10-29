import { useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";

/** Temps passé à chaque étape du chemin d'un ordre : assez pour suivre, pas pour attendre. */
const STAGE_MS = 450;

/**
 * Avancée de l'ordre de démonstration dans ses quatre étapes (ticket, risque, exécution,
 * portefeuille) : à chaque nouveau résultat, de la première à la dernière atteinte (`lastStage`),
 * une étape après l'autre. Avec moins d'animations, toutes les étapes sont montrées d'un coup.
 */
export function useOrderStages(resultKey: unknown, lastStage: number): number {
  const isReduced = useReducedMotion() === true;
  const [stage, setStage] = useState({ key: resultKey, value: 1 });
  const current = stage.key === resultKey ? stage.value : 1;

  useEffect(() => {
    if (isReduced || resultKey === null || current >= lastStage) {
      return undefined;
    }
    const timer = setTimeout(() => {
      setStage({ key: resultKey, value: current + 1 });
    }, STAGE_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [isReduced, resultKey, current, lastStage]);

  if (resultKey === null) {
    return 0;
  }
  return isReduced ? lastStage : current;
}
