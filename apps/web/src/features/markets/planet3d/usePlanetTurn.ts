import { useEffect, useState } from "react";

/** Un écran tactile de téléphone ou de tablette : le visiteur peut être sur un réseau lent. */
const TOUCH_SCREEN_QUERY = "(max-width: 1023px) and (pointer: coarse)";
const TOUCH_SCREEN_DELAY_MS = 5_000;
const FIRST_GESTURES = ["pointerdown", "scroll", "keydown"] as const;

/**
 * Le moment de charger la 3D (ADR-030 D3). Sur grand écran, tout de suite. Sur écran tactile, au
 * premier geste ou après quelques secondes : three.js pèse 132 Ko et bloque le fil principal, un
 * visiteur pressé ne doit pas le payer ; celui qui reste voit la planète arriver en fondu.
 */
export function usePlanetTurn(): boolean {
  const [isItsTurn, setIsItsTurn] = useState(() => !window.matchMedia(TOUCH_SCREEN_QUERY).matches);
  useEffect(() => {
    if (isItsTurn) {
      return undefined;
    }
    const start = () => {
      setIsItsTurn(true);
    };
    const delay = window.setTimeout(start, TOUCH_SCREEN_DELAY_MS);
    for (const gesture of FIRST_GESTURES) {
      window.addEventListener(gesture, start, { once: true, passive: true });
    }
    return () => {
      window.clearTimeout(delay);
      for (const gesture of FIRST_GESTURES) {
        window.removeEventListener(gesture, start);
      }
    };
  }, [isItsTurn]);
  return isItsTurn;
}
