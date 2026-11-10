import { ChevronLeft, ChevronRight } from "lucide-react";
import { Children, type ReactNode, useRef } from "react";

import { classNames } from "@/shared/lib/class-names";
import { useScrollEdges } from "@/shared/lib/use-scroll-edges";

/** Un défilement d'environ une carte et demie par clic. */
const SCROLL_RATIO = 0.8;

/**
 * Une rangée de cartes qui défile à l'horizontale (EXT-68, références de design) : chaque carte
 * s'aligne en butée, deux flèches la font défiler ; le doigt, la molette et le clavier aussi (la
 * rangée est une liste, chaque carte un lien atteignable par Tab). Une flèche sans rien à montrer
 * de son côté est désactivée ; quand toutes les cartes tiennent, les deux s'effacent, leur place
 * gardée (rien ne bouge quand la largeur est mesurée).
 */
export function CardRow({ label, children }: { label: string; children: ReactNode }) {
  const row = useRef<HTMLUListElement>(null);
  const edges = useScrollEdges(row, Children.count(children));
  const isScrollable = edges.canScrollLeft || edges.canScrollRight;
  const scroll = (direction: 1 | -1) => {
    const element = row.current;
    if (element !== null) {
      element.scrollBy({
        left: direction * element.clientWidth * SCROLL_RATIO,
        behavior: "smooth",
      });
    }
  };
  return (
    <div className="relative">
      <ul
        ref={row}
        aria-label={label}
        className="flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-smooth pb-2 [scrollbar-width:thin] motion-reduce:scroll-auto"
      >
        {children}
      </ul>
      <div className={classNames("mt-1 flex justify-end gap-2", !isScrollable && "invisible")}>
        <button
          type="button"
          disabled={!edges.canScrollLeft}
          onClick={() => {
            scroll(-1);
          }}
          className="inline-flex size-10 items-center justify-center rounded-full border border-border text-text-muted hover:bg-surface-2 hover:text-text disabled:opacity-40 disabled:hover:bg-transparent"
        >
          <ChevronLeft size={18} aria-hidden="true" />
          <span className="sr-only">Cartes précédentes : {label}</span>
        </button>
        <button
          type="button"
          disabled={!edges.canScrollRight}
          onClick={() => {
            scroll(1);
          }}
          className="inline-flex size-10 items-center justify-center rounded-full border border-border text-text-muted hover:bg-surface-2 hover:text-text disabled:opacity-40 disabled:hover:bg-transparent"
        >
          <ChevronRight size={18} aria-hidden="true" />
          <span className="sr-only">Cartes suivantes : {label}</span>
        </button>
      </div>
    </div>
  );
}
