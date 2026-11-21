import { type RefObject, useEffect, useState } from "react";

/** Hauteur supposée de la zone avant sa première mesure (une image plus tard). */
const FIRST_FRAME_HEIGHT_PX = 600;

/**
 * Lignes à dessiner dans une liste qui défile avec la page, toutes de même hauteur : celles de la
 * partie à l'écran, plus `overscan` de chaque côté. La position est relue au plus une fois par
 * image (requestAnimationFrame), au défilement de la page comme quand ce qui précède change de
 * hauteur.
 */
export function useFixedRowWindow(
  listBody: RefObject<HTMLElement | null>,
  rowCount: number,
  rowHeight: number,
  overscan: number,
  /**
   * La zone qui défile, quand la liste défile dans son propre cadre (catalogue de Marchés,
   * EXT-226) ; sinon, la page.
   */
  scrollArea?: RefObject<HTMLElement | null>,
): { first: number; last: number; totalHeight: number } {
  const [viewport, setViewport] = useState({ top: 0, height: FIRST_FRAME_HEIGHT_PX });
  useEffect(() => {
    const element = listBody.current;
    if (element === null) {
      return;
    }
    let frame = 0;
    const area = scrollArea?.current ?? null;
    const measure = () => {
      frame = 0;
      const { top } = element.getBoundingClientRect();
      if (area !== null) {
        // Dans son cadre : la position se compte depuis le haut de la zone qui défile
        const areaTop = area.getBoundingClientRect().top;
        setViewport({ top: Math.max(0, areaTop - top), height: area.clientHeight });
        return;
      }
      // Négatif quand le haut de la liste est passé au-dessus de l'écran
      setViewport({ top: Math.max(0, -top), height: window.innerHeight });
    };
    const scheduleMeasure = () => {
      if (frame === 0) {
        frame = requestAnimationFrame(measure);
      }
    };
    scheduleMeasure();
    window.addEventListener("scroll", scheduleMeasure, { passive: true });
    area?.addEventListener("scroll", scheduleMeasure, { passive: true });
    window.addEventListener("resize", scheduleMeasure, { passive: true });
    const observer = new ResizeObserver(scheduleMeasure);
    observer.observe(document.documentElement);
    if (area !== null) {
      observer.observe(area);
    }
    return () => {
      window.removeEventListener("scroll", scheduleMeasure);
      area?.removeEventListener("scroll", scheduleMeasure);
      window.removeEventListener("resize", scheduleMeasure);
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [listBody, scrollArea]);
  // Page descendue plus bas que la liste : les dernières lignes restent dessinées
  const first = Math.max(0, Math.min(Math.floor(viewport.top / rowHeight), rowCount) - overscan);
  const last = Math.min(
    rowCount,
    Math.ceil((viewport.top + viewport.height) / rowHeight) + overscan,
  );
  return { first, last, totalHeight: rowCount * rowHeight };
}
