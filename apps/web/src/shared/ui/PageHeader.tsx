import type { ReactNode } from "react";

import { BackLink } from "./BackLink";
import { PagePurpose } from "./PagePurpose";

interface PageHeaderProps {
  title: ReactNode;
  /** Le lien de retour, toujours en haut à gauche, au-dessus du titre (ADR-049 D2). */
  backLink?: { to: string; label: string };
  /** La nature des données de l'écran (« Simulé », « Fictif »…), toujours juste après le titre. */
  badges?: ReactNode;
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
 * En-tête de chaque écran de l'application (étape C, homogénéité) : le lien de retour en haut à
 * gauche, le titre suivi de la nature des données, « À quoi sert cette page » (EXT-62), un
 * complément court s'il le faut, et les actions à droite, alignées sur la dernière ligne (sous le texte sur un petit
 * écran). Le titre est équilibré : un « ? » ne reste jamais seul à la ligne.
 */
export function PageHeader({
  title,
  backLink,
  badges,
  description,
  actions,
  children,
  headingLevel = 1,
}: PageHeaderProps) {
  const Heading = headingLevel === 1 ? "h1" : "h3";
  return (
    <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div className="min-w-0 md:flex-1">
        {backLink !== undefined && (
          <div className="mb-3">
            <BackLink to={backLink.to} label={backLink.label} />
          </div>
        )}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <Heading className="text-[clamp(1.9rem,3.6vw,2.75rem)] leading-[1.12] font-normal tracking-[-0.015em] text-balance">
            {title}
          </Heading>
          {badges !== undefined && (
            <div className="flex flex-wrap items-center gap-2">{badges}</div>
          )}
        </div>
        {/* L'objectif de la page (EXT-62) ; pas dans un en-tête montré en exemple (/design) */}
        {headingLevel === 1 && <PagePurpose className="mt-2" />}
        {description !== undefined && (
          <p className="mt-1 max-w-3xl text-sm text-text-muted">{description}</p>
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
