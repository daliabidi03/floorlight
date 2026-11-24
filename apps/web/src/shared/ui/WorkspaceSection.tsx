import { type ReactNode, useId } from "react";

import { classNames } from "@/shared/lib/class-names";

import { CardHeadingLevelContext } from "./card-heading-level";

/**
 * Une zone d'un espace de travail (ADR-104 D6) : un titre à 24 px qui regroupe plusieurs panneaux
 * (titres à 16 px), une ligne qui dit ce qu'on y trouve, puis les panneaux. Les panneaux dessous
 * prennent un titre de niveau 3 : la hiérarchie se lit à l'écran comme pour un lecteur d'écran.
 */
export function WorkspaceSection({
  title,
  subtitle,
  actions,
  className,
  children,
}: {
  title: string;
  /** Une ligne, 12 mots au plus : ce que la zone montre. */
  subtitle?: string;
  /** Une action de la zone, à droite du titre (export, lien). */
  actions?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  const titleId = useId();
  return (
    <section
      aria-labelledby={titleId}
      className={classNames("flex min-w-0 flex-col gap-4", className)}
    >
      <header className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 id={titleId} className="text-base font-semibold text-text text-balance">
            {title}
          </h2>
          {subtitle !== undefined && <p className="text-sm text-text-muted">{subtitle}</p>}
        </div>
        {actions !== undefined && (
          <div className="flex flex-wrap items-center gap-2">{actions}</div>
        )}
      </header>
      <CardHeadingLevelContext value={3}>{children}</CardHeadingLevelContext>
    </section>
  );
}
