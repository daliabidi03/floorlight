import { Inbox, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

interface EmptyStateProps {
  title: string;
  /** Explication : pourquoi c'est vide et ce que l'utilisateur peut faire. */
  description: string;
  /** L'icône de l'état ; un bac vide par défaut. */
  icon?: LucideIcon;
  /** Action proposée (bouton ou lien). */
  action?: ReactNode;
  /** Dans un widget : sur une ligne, sans grand cadre. */
  isCompact?: boolean;
}

/** État vide : une petite icône, la cause et l'action suivante (audit du 23/12/2026). */
export function EmptyState({
  title,
  description,
  icon: Icon = Inbox,
  action,
  isCompact = false,
}: EmptyStateProps) {
  if (isCompact) {
    return (
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-field border border-dashed border-border px-4 py-3">
        <Icon size={20} aria-hidden="true" className="shrink-0 text-text-muted" />
        {/* Une largeur minimale : sur téléphone, l'action passe à la ligne au lieu d'écraser le texte */}
        <div className="min-w-48 flex-1 text-sm">
          <p className="font-medium text-text">{title}</p>
          <p className="text-text-muted">{description}</p>
        </div>
        {action}
      </div>
    );
  }
  return (
    <div className="flex flex-col items-center gap-2 rounded-card border border-dashed border-border px-6 py-8 text-center">
      <Icon size={24} aria-hidden="true" className="text-text-muted" />
      <p className="font-display text-lg text-text">{title}</p>
      <p className="max-w-md text-sm text-text-muted">{description}</p>
      {action}
    </div>
  );
}
