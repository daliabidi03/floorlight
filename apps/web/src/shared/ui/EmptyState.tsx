import { Inbox } from "lucide-react";
import type { ReactNode } from "react";

interface EmptyStateProps {
  title: string;
  /** Explication : pourquoi c'est vide et ce que l'utilisateur peut faire. */
  description: string;
  icon?: ReactNode;
  /** Action proposée (bouton ou lien). */
  action?: ReactNode;
  /**
   * Dans un widget (tableau de bord) : sur une ligne, sans grand cadre ; la même explication et la
   * même action prennent quatre fois moins de hauteur (passe de design 3).
   */
  isCompact?: boolean;
}

/** État vide : explication + action proposée (docs/02 §6, règle 8). */
export function EmptyState({
  title,
  description,
  icon,
  action,
  isCompact = false,
}: EmptyStateProps) {
  if (isCompact) {
    return (
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-field border border-dashed border-border px-4 py-3">
        <span className="shrink-0 text-text-muted">
          {icon ?? <Inbox size={20} aria-hidden="true" />}
        </span>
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
      <span className="text-text-muted">{icon ?? <Inbox size={32} aria-hidden="true" />}</span>
      <p className="font-display text-lg text-text">{title}</p>
      <p className="max-w-md text-sm text-text-muted">{description}</p>
      {action}
    </div>
  );
}
