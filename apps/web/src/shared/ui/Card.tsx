import { type ReactNode, useId } from "react";

import { classNames } from "@/shared/lib/class-names";
import { useSurfaceClasses } from "@/shared/lib/surface";

interface CardProps {
  title?: string;
  description?: string;
  /** Actions placées à droite du titre (boutons, filtres). */
  actions?: ReactNode;
  headingLevel?: 2 | 3;
  className?: string;
  children: ReactNode;
}

/**
 * Carte : surface qui regroupe un contenu ; la profondeur vient de la couleur, pas d'ombres (sauf
 * au tableau de bord, où la carte est en verre : `GlassSurface`).
 * Titre avec césure française : un long mot (« macroéconomiques ») ne déborde pas à 320 px.
 */
export function Card({
  title,
  description,
  actions,
  headingLevel = 2,
  className,
  children,
}: CardProps) {
  const titleId = useId();
  const surface = useSurfaceClasses();
  const Heading = headingLevel === 2 ? "h2" : "h3";
  return (
    <section
      aria-labelledby={title === undefined ? undefined : titleId}
      className={classNames("rounded-card p-6", surface, className)}
    >
      {(title !== undefined || actions !== undefined) && (
        // Actions à droite du titre, même sous une longue description ; sous lui sur un petit écran
        <header className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 sm:flex-1">
            {title !== undefined && (
              <Heading id={titleId} className="text-lg text-text hyphens-auto">
                {title}
              </Heading>
            )}
            {description !== undefined && (
              <p className="mt-1 text-sm text-text-muted">{description}</p>
            )}
          </div>
          {actions !== undefined && (
            <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>
          )}
        </header>
      )}
      {children}
    </section>
  );
}
