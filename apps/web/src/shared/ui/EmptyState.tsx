import type { ReactNode } from "react";

import { type ArchiveSlug, pageImageOf } from "@/shared/lib/archive-images";

import { ArchivePicture } from "./ArchivePicture";

interface EmptyStateProps {
  title: string;
  /** Explication : pourquoi c'est vide et ce que l'utilisateur peut faire. */
  description: string;
  /**
   * Petite image réelle (EXT-64) ; par défaut, celle de la page ouverte (EXT-108), sinon un
   * registre ouvert : rien n'y est encore inscrit.
   */
  image?: ArchiveSlug;
  /** Action proposée (bouton ou lien). */
  action?: ReactNode;
  /**
   * Dans un widget (tableau de bord) : sur une ligne, sans grand cadre ; la même explication et la
   * même action prennent quatre fois moins de hauteur (passe de design 3).
   */
  isCompact?: boolean;
}

/** L'image de la page ouverte, lue dans l'adresse du navigateur ; un registre ouvert sinon. */
function defaultImage(): ArchiveSlug {
  return pageImageOf(window.location.pathname) ?? "registre";
}

/** État vide : une petite image réelle, l'explication et l'action proposée (docs/02 §6, règle 8). */
export function EmptyState({
  title,
  description,
  image = defaultImage(),
  action,
  isCompact = false,
}: EmptyStateProps) {
  if (isCompact) {
    return (
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-field border border-dashed border-border px-4 py-3">
        <ArchivePicture slug={image} size={40} />
        <div className="min-w-0 flex-1 text-sm">
          <p className="font-medium text-text">{title}</p>
          <p className="text-text-muted">{description}</p>
        </div>
        {action}
      </div>
    );
  }
  return (
    <div className="flex flex-col items-center gap-3 rounded-card border border-dashed border-border px-6 py-10 text-center">
      <ArchivePicture slug={image} size={72} />
      <p className="font-display text-lg text-text">{title}</p>
      <p className="max-w-md text-sm text-text-muted">{description}</p>
      {action}
    </div>
  );
}
