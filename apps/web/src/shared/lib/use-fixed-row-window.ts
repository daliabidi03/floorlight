import { type RefObject, useEffect, useState } from "react";

/** Hauteur supposée de la zone avant sa première mesure (une image plus tard). */
const FIRST_FRAME_HEIGHT_PX = 600;

/**
 * Lignes à dessiner dans une liste défilante dont toutes les lignes ont la même hauteur : celles
 * de la partie visible, plus `overscan` de chaque côté. La position de défilement est relue au
 * plus une fois par image (requestAnimationFrame) ; la taille de la zone, à chaque changement.
 */
export function useFixedRowWindow(
  scrollArea: RefObject<HTMLElement | null>,
  rowCount: number,
  rowHeight: number,
  overscan: number,
): { first: number; last: number; totalHeight: number } {
  const [viewport, setViewport] = useState({ top: 0, height: FIRST_FRAME_HEIGHT_PX });
  useEffect(() => {
    const element = scrollArea.current;
    if (element === null) {
      return;
    }
    let frame = 0;
    const measure = () => {
      frame = 0;
      setViewport({ top: element.scrollTop, height: element.clientHeight });
    };
    const scheduleMeasure = () => {
      if (frame === 0) {
        frame = requestAnimationFrame(measure);
      }
    };
    scheduleMeasure();
    element.addEventListener("scroll", scheduleMeasure, { passive: true });
    const observer = new ResizeObserver(scheduleMeasure);
    observer.observe(element);
    return () => {
      element.removeEventListener("scroll", scheduleMeasure);
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [scrollArea]);
  const first = Math.max(0, Math.floor(viewport.top / rowHeight) - overscan);
  const last = Math.min(
    rowCount,
    Math.ceil((viewport.top + viewport.height) / rowHeight) + overscan,
  );
  return { first, last, totalHeight: rowCount * rowHeight };
}
