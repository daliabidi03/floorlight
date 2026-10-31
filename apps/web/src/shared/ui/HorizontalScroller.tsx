import { ChevronLeft, ChevronRight } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";

import { classNames } from "@/shared/lib/class-names";

interface HorizontalScrollerProps {
  /** Nom de la rangée, lu par les lecteurs d'écran (« Plus fortes hausses »). */
  label: string;
  children: ReactNode;
}

/** Marge sous laquelle on considère la rangée au bout (arrondis des navigateurs). */
const EDGE = 4;

/**
 * Rangée de cartes qui défile horizontalement (refonte 2), avec ses flèches « précédent » et
 * « suivant » : elles avancent d'une largeur de rangée, et disparaissent au bout. Le clavier
 * parcourt les cartes avec Tab ; la molette et le doigt font défiler ; jamais de défilement de la
 * page entière. Défilement doux, sauf si l'utilisateur demande moins d'animations.
 *
 * La liste est positionnée : un texte pour lecteurs d'écran (position absolue) d'une carte reste
 * rogné par elle. Sans cela, il s'accrochait au cadre extérieur et élargissait toute la page
 * (trouvé par le parcours « sans défilement horizontal », 31/10/2026).
 */
export function HorizontalScroller({ label, children }: HorizontalScrollerProps) {
  const rowRef = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ isAtStart: true, isAtEnd: true });

  useEffect(() => {
    const row = rowRef.current;
    if (row === null) {
      return undefined;
    }
    const measure = () => {
      setEdges({
        isAtStart: row.scrollLeft <= EDGE,
        isAtEnd: row.scrollLeft + row.clientWidth >= row.scrollWidth - EDGE,
      });
    };
    measure();
    row.addEventListener("scroll", measure, { passive: true });
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    observer?.observe(row);
    return () => {
      row.removeEventListener("scroll", measure);
      observer?.disconnect();
    };
  }, [children]);

  function scrollBy(direction: 1 | -1) {
    const row = rowRef.current;
    if (row === null) {
      return;
    }
    const isReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    row.scrollBy({
      left: direction * row.clientWidth * 0.9,
      behavior: isReduced ? "auto" : "smooth",
    });
  }

  return (
    <div className="relative">
      <ul
        ref={rowRef}
        aria-label={label}
        className="relative flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-smooth pb-2 [scrollbar-width:thin] motion-reduce:scroll-auto"
      >
        {children}
      </ul>
      <ScrollButton direction={-1} isHidden={edges.isAtStart} label={label} onClick={scrollBy} />
      <ScrollButton direction={1} isHidden={edges.isAtEnd} label={label} onClick={scrollBy} />
    </div>
  );
}

function ScrollButton({
  direction,
  isHidden,
  label,
  onClick,
}: {
  direction: 1 | -1;
  isHidden: boolean;
  label: string;
  onClick: (direction: 1 | -1) => void;
}) {
  const Icon = direction === 1 ? ChevronRight : ChevronLeft;
  return (
    <button
      type="button"
      aria-label={`${direction === 1 ? "Suivants" : "Précédents"} : ${label}`}
      tabIndex={isHidden ? -1 : 0}
      aria-hidden={isHidden}
      onClick={() => {
        onClick(direction);
      }}
      className={classNames(
        "absolute top-1/2 z-10 flex size-10 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-surface-1 text-text shadow-md transition-opacity duration-[var(--duration-standard)] hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-accent motion-reduce:transition-none",
        direction === 1 ? "-right-3" : "-left-3",
        isHidden && "pointer-events-none opacity-0",
      )}
    >
      <Icon aria-hidden="true" className="size-5" />
    </button>
  );
}
