import { type RefObject, useEffect, useLayoutEffect, useRef, useState } from "react";

/**
 * Largeur d'un élément, suivie quand il change de taille : un graphique se dessine en vrais pixels,
 * ses textes gardent leur taille sur un téléphone. `fallback` avant la première mesure, et là où
 * ResizeObserver n'existe pas (tests). La première mesure se fait avant le premier affichage : un
 * choix de mise en page qui en dépend (l'image d'un en-tête) ne fait rien bouger après coup.
 */
export function useElementWidth<Element extends HTMLElement>(
  fallback: number,
): [RefObject<Element | null>, number] {
  const ref = useRef<Element | null>(null);
  const [width, setWidth] = useState(fallback);
  useLayoutEffect(() => {
    const measured = ref.current?.getBoundingClientRect().width ?? 0;
    if (measured > 0) {
      setWidth(measured);
    }
  }, []);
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
