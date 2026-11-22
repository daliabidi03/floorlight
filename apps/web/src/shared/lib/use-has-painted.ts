import { useEffect, useState } from "react";

/**
 * Vrai une fois l'écran peint une première fois (une image, puis la fin de la tâche en cours). Une
 * lecture lourde qui attend ce moment ne passe plus devant le premier affichage : sur l'agent IA
 * (EXT-233), l'entraînement complet (près de 500 Ko) partait parfois avant lui, et Lighthouse le
 * comptait dans le temps du plus grand affichage (1,9 s ou 3,8 s selon la course).
 */
export function useHasPainted(): boolean {
  const [hasPainted, setHasPainted] = useState(() => typeof requestAnimationFrame === "undefined");
  useEffect(() => {
    if (hasPainted) {
      return undefined;
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    const frame = requestAnimationFrame(() => {
      timer = setTimeout(() => {
        setHasPainted(true);
      }, 0);
    });
    return () => {
      cancelAnimationFrame(frame);
      if (timer !== undefined) {
        clearTimeout(timer);
      }
    };
  }, [hasPainted]);
  return hasPainted;
}
