import { type RefObject, useEffect, useState } from "react";

/**
 * Vrai dès que l'élément approche de l'écran (à `marginPx` près), et le reste : ce qui est loin du
 * premier écran n'est chargé que pour le visiteur qui descend. Sans IntersectionObserver, tout de
 * suite vrai. `isObserving` à faux retarde l'observation, le temps que la page prenne sa hauteur.
 */
export function useIsNearViewport(
  element: RefObject<Element | null>,
  marginPx: number,
  isObserving = true,
): boolean {
  const [isNear, setIsNear] = useState(() => typeof IntersectionObserver === "undefined");
  useEffect(() => {
    const target = element.current;
    if (target === null || isNear || !isObserving) {
      return undefined;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting === true) {
          setIsNear(true);
        }
      },
      { rootMargin: `${String(marginPx)}px` },
    );
    observer.observe(target);
    return () => {
      observer.disconnect();
    };
  }, [element, isNear, isObserving, marginPx]);
  return isNear;
}
