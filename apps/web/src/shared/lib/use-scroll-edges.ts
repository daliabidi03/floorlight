import { type RefObject, useEffect, useState } from "react";

/** En deçà de ce nombre de pixels d'un bord, la zone est considérée au bord. */
const EDGE_PX = 4;

export interface ScrollEdges {
  canScrollLeft: boolean;
  canScrollRight: boolean;
}

/**
 * Ce qui reste à voir de part et d'autre d'une zone qui défile horizontalement : la largeur
 * cachée à gauche et à droite, relue au défilement et quand la zone change de taille.
 */
export function useScrollEdges(
  ref: RefObject<HTMLElement | null>,
  contentKey: unknown,
): ScrollEdges {
  const [edges, setEdges] = useState<ScrollEdges>({ canScrollLeft: false, canScrollRight: false });
  useEffect(() => {
    const zone = ref.current;
    if (zone === null) {
      return undefined;
    }
    const measure = () => {
      const hiddenRight = zone.scrollWidth - zone.clientWidth - zone.scrollLeft;
      setEdges({ canScrollLeft: zone.scrollLeft > EDGE_PX, canScrollRight: hiddenRight > EDGE_PX });
    };
    measure();
    zone.addEventListener("scroll", measure, { passive: true });
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    observer?.observe(zone);
    return () => {
      zone.removeEventListener("scroll", measure);
      observer?.disconnect();
    };
  }, [ref, contentKey]);
  return edges;
}
