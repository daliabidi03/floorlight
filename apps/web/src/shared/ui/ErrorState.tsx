import { RefreshCw, TriangleAlert } from "lucide-react";

import { Button } from "./Button";

interface ErrorStateProps {
  title?: string;
  /** Ce qui s'est passé et ce qu'il faut faire, en français simple (docs/02 §9). */
  message: string;
  /** Référence de la requête, utile au support pour retrouver les logs. */
  correlationId?: string | null;
  onRetry?: () => void;
}

/** État d'erreur : message humain + « Réessayer » (docs/02 §6, règle 8). */
export function ErrorState({
  title = "Impossible d'afficher ces données",
  message,
  correlationId,
  onRetry,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="flex flex-col items-start gap-3 rounded-card border border-loss bg-surface-1 p-5"
    >
      <p className="flex items-center gap-2 font-semibold text-loss-text">
        <TriangleAlert size={18} aria-hidden="true" />
        {title}
      </p>
      <p className="text-sm text-text">{message}</p>
      {correlationId != null && (
        <p className="text-xs text-text-muted">
          Référence : <span className="font-numeric">{correlationId}</span>
        </p>
      )}
      {onRetry !== undefined && (
        <Button
          variant="secondary"
          size="sm"
          icon={<RefreshCw size={16} aria-hidden="true" />}
          onClick={onRetry}
        >
          Réessayer
        </Button>
      )}
    </div>
  );
}
