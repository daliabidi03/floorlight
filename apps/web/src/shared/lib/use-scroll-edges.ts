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

/** Le côté où du contenu reste caché : à gauche, à droite, des deux côtés. */
export type HiddenSide = "gauche" | "droite" | "deux";

export function hiddenSideOf(edges: ScrollEdges): HiddenSide | undefined {
  if (edges.canScrollLeft && edges.canScrollRight) {
    return "deux";
  }
  if (edges.canScrollLeft) {
    return "gauche";
  }
  return edges.canScrollRight ? "droite" : undefined;
}

/**
 * L'ombre intérieure du bord derrière lequel du contenu reste caché (relecture à 768 px, EXT-43) :
 * une zone qui défile le dit, sans dépendre de la couleur de son fond. Elle reste au bord pendant
 * le défilement.
 */
const EDGE_SHADOWS: Record<HiddenSide, string> = {
  gauche: "shadow-[inset_14px_0_12px_-12px_rgb(0_0_0_/_0.45)]",
  droite: "shadow-[inset_-14px_0_12px_-12px_rgb(0_0_0_/_0.45)]",
  deux: "shadow-[inset_14px_0_12px_-12px_rgb(0_0_0_/_0.45),inset_-14px_0_12px_-12px_rgb(0_0_0_/_0.45)]",
};

export function edgeShadowOf(edges: ScrollEdges): string {
  const side = hiddenSideOf(edges);
  return side === undefined ? "" : EDGE_SHADOWS[side];
}
