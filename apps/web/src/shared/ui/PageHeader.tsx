import type { ReactNode } from "react";

interface PageHeaderProps {
  title: ReactNode;
  /** Ce que l'écran permet, en une ou deux phrases. */
  description?: ReactNode;
  /** Boutons et choix de l'écran, à droite du titre (sous lui sur un petit écran). */
  actions?: ReactNode;
  /** Ce qui suit la description (exigences couvertes, badges). */
  children?: ReactNode;
  /** 1 pour un écran ; 3 pour le montrer en exemple dans une page (/design). */
  headingLevel?: 1 | 3;
}

/**
 * En-tête de chaque écran de l'application (étape C, homogénéité) : le titre, une description à
 * une largeur de lecture confortable, et les actions à droite, alignées sur la dernière ligne (sous
 * le texte sur un petit écran). Le titre est équilibré : un « ? » ne reste jamais seul à la ligne.
 */
export function PageHeader({
  title,
  description,
  actions,
  children,
  headingLevel = 1,
}: PageHeaderProps) {
  const Heading = headingLevel === 1 ? "h1" : "h3";
  return (
    <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div className="min-w-0 md:flex-1">
        <Heading className="text-[clamp(1.9rem,3.6vw,2.75rem)] leading-[1.12] font-light tracking-[-0.03em] text-balance">
          {title}
        </Heading>
        {description !== undefined && (
          <p className="mt-2 max-w-3xl text-text-muted">{description}</p>
        )}
        {children}
      </div>
      {actions !== undefined && (
        <div className="flex min-w-0 flex-wrap items-end gap-3 md:max-w-[60%] md:shrink-0 md:justify-end">
          {actions}
        </div>
      )}
    </header>
  );
}
