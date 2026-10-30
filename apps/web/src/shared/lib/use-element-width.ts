import { type RefObject, useEffect, useRef, useState } from "react";

/**
 * Largeur d'un élément, suivie quand il change de taille : un graphique se dessine en vrais pixels,
 * ses textes gardent leur taille sur un téléphone. `fallback` avant la première mesure, et là où
 * ResizeObserver n'existe pas (tests).
 */
export function useElementWidth<Element extends HTMLElement>(
  fallback: number,
): [RefObject<Element | null>, number] {
  const ref = useRef<Element | null>(null);
  const [width, setWidth] = useState(fallback);
  useEffect(() => {
    const element = ref.current;
    if (element === null || typeof ResizeObserver === "undefined") {
      return undefined;
    }
    const observer = new ResizeObserver(([entry]) => {
      if (entry !== undefined && entry.contentRect.width > 0) {
        setWidth(entry.contentRect.width);
      }
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, []);
  return [ref, width];
}
