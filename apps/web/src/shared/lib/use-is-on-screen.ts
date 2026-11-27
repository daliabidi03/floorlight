import { type RefObject, useEffect, useState } from "react";

/**
 * Vrai tant qu'une partie de l'élément est à l'écran, faux une fois sorti en défilant (EXT-242 :
 * le cours de la rangée collée de la fiche n'apparaît qu'après l'en-tête). Sans
 * IntersectionObserver, toujours vrai : rien n'est caché faute de mesure.
 */
export function useIsOnScreen(element: RefObject<Element | null>): boolean {
  const [isOnScreen, setIsOnScreen] = useState(true);
  useEffect(() => {
    const target = element.current;
    if (target === null || typeof IntersectionObserver === "undefined") {
      return undefined;
    }
    const observer = new IntersectionObserver(([entry]) => {
      setIsOnScreen(entry?.isIntersecting ?? true);
    });
    observer.observe(target);
    return () => {
      observer.disconnect();
    };
  }, [element]);
  return isOnScreen;
}
