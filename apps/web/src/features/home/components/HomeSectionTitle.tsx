import type { ReactNode } from "react";

import { classNames } from "@/shared/lib/class-names";

const SIZES = {
  /** Le titre porte la section. */
  vast: "text-[clamp(3rem,9vw,8.5rem)] leading-[0.98] tracking-[-0.05em]",
  standard: "text-[clamp(2.4rem,5.4vw,4.75rem)] leading-[1.03] tracking-[-0.04em]",
  /** Un chiffre ou un grand titre domine déjà : le titre de section s'efface. */
  quiet: "text-[clamp(1.75rem,3vw,2.5rem)] leading-[1.1] tracking-[-0.03em]",
} as const;

interface HomeSectionTitleProps {
  id: string;
  title: string;
  size?: keyof typeof SIZES;
  /** Une phrase utile, au plus. */
  lead?: ReactNode;
  actions?: ReactNode;
}

/**
 * Le titre d'une section de la page d'accueil (ADR-033 D1) : court, aligné à gauche, sans étiquette
 * au-dessus. Sa taille change selon ce qui domine la section : dix titres identiques feraient un
 * motif, pas un rythme.
 */
export function HomeSectionTitle({
  id,
  title,
  size = "standard",
  lead,
  actions,
}: HomeSectionTitleProps) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
      <div className="min-w-0">
        <h2
          id={id}
          className={classNames("font-display font-extralight text-balance", SIZES[size])}
        >
          {title}
        </h2>
        {lead !== undefined && <p className="mt-4 max-w-xl text-lg text-text-muted">{lead}</p>}
      </div>
      {actions !== undefined && <div className="ml-auto">{actions}</div>}
    </header>
  );
}
