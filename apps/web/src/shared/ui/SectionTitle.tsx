import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";

interface SectionTitleProps {
  id: string;
  title: string;
  /** Page complète du sujet : le titre devient un lien suivi d'un chevron « › ». */
  to?: string;
  description?: ReactNode;
  /** Commandes à droite du titre (période, filtres). */
  actions?: ReactNode;
}

/**
 * Titre d'une section de page (refonte 2, docs/02 §7) : le même partout, suivi d'un chevron qui mène
 * à la page complète, avec ses commandes à droite.
 */
export function SectionTitle({ id, title, to, description, actions }: SectionTitleProps) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="min-w-0">
        <h2
          id={id}
          className="font-display text-2xl font-normal tracking-[-0.015em] md:text-[2rem]"
        >
          {to === undefined ? (
            title
          ) : (
            <Link
              to={to}
              className="group inline-flex items-center gap-1 rounded-field hover:text-accent-text focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
            >
              {title}
              <ChevronRight
                aria-hidden="true"
                className="size-6 transition-transform duration-[var(--duration-fast)] group-hover:translate-x-0.5 motion-reduce:transition-none"
              />
            </Link>
          )}
        </h2>
        {description !== undefined && (
          <p className="mt-1 max-w-3xl text-sm text-text-muted">{description}</p>
        )}
      </div>
      {actions !== undefined && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
