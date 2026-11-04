import { type RefObject, useEffect, useState } from "react";

/**
 * Vrai dès que l'élément approche de l'écran (à `marginPx` près), et le reste : ce qui est loin du
 * premier écran n'est chargé que pour le visiteur qui descend. Sans IntersectionObserver, tout de
 * suite vrai.
 */
export function useIsNearViewport(element: RefObject<Element | null>, marginPx: number): boolean {
  const [isNear, setIsNear] = useState(() => typeof IntersectionObserver === "undefined");
  useEffect(() => {
    const target = element.current;
    if (target === null || isNear) {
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
  }, [element, isNear, marginPx]);
  return isNear;
}
