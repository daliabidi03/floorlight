import { Inbox } from "lucide-react";
import type { ReactNode } from "react";

interface EmptyStateProps {
  title: string;
  /** Explication : pourquoi c'est vide et ce que l'utilisateur peut faire. */
  description: string;
  icon?: ReactNode;
  /** Action proposée (bouton ou lien). */
  action?: ReactNode;
}

/** État vide : explication + action proposée (docs/02 §6, règle 8). */
export function EmptyState({ title, description, icon, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-card border border-dashed border-border px-6 py-10 text-center">
      <span className="text-text-muted">{icon ?? <Inbox size={32} aria-hidden="true" />}</span>
      <p className="font-display text-lg text-text">{title}</p>
      <p className="max-w-md text-sm text-text-muted">{description}</p>
      {action}
    </div>
  );
}
