import type { ReactNode } from "react";

interface HomeSectionTitleProps {
  id: string;
  title: string;
  /** Une phrase utile, au plus. */
  lead?: ReactNode;
  actions?: ReactNode;
}

/**
 * Le titre d'une section de la page d'accueil (ADR-033 D1) : court, grand, aligné à gauche. La
 * hiérarchie vient de la taille et du vide, pas d'une étiquette au-dessus.
 */
export function HomeSectionTitle({ id, title, lead, actions }: HomeSectionTitleProps) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
      <div className="min-w-0 max-w-3xl">
        <h2
          id={id}
          className="font-display text-[clamp(2.4rem,5.4vw,4.75rem)] leading-[1.03] font-extralight tracking-[-0.04em] text-balance"
        >
          {title}
        </h2>
        {lead !== undefined && <p className="mt-4 max-w-xl text-lg text-text-muted">{lead}</p>}
      </div>
      {actions}
    </header>
  );
}
