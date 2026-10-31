import { type RefObject, useEffect, useRef, useState } from "react";

/**
 * Hauteur d'un élément, suivie quand il change de taille : un graphique remplit la place que sa
 * carte lui laisse (résumé des marchés). L'élément mesuré doit tirer sa hauteur de son cadre, pas
 * de son contenu (contenu en position absolue), sinon la mesure s'emballerait. `fallback` avant la
 * première mesure, et là où ResizeObserver n'existe pas (tests).
 */
export function useElementHeight<Element extends HTMLElement>(
  fallback: number,
): [RefObject<Element | null>, number] {
  const ref = useRef<Element | null>(null);
  const [height, setHeight] = useState(fallback);
  useEffect(() => {
    const element = ref.current;
    if (element === null || typeof ResizeObserver === "undefined") {
      return undefined;
    }
    const observer = new ResizeObserver(([entry]) => {
      if (entry !== undefined && entry.contentRect.height > 0) {
        setHeight(entry.contentRect.height);
      }
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, []);
  return [ref, height];
}
