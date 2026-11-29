import { X } from "lucide-react";

/** Un filtre actif, retiré d'un clic sur sa croix (refonte 2, ADR-022 D10). */
export function FilterChip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <li className="inline-flex min-h-8 items-center gap-0.5 rounded-field border border-border bg-surface-2 pl-3 text-sm text-text">
      {label}
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Retirer le filtre : ${label}`}
        className="inline-flex size-8 items-center justify-center rounded-full text-text-muted hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <X size={14} aria-hidden="true" />
      </button>
    </li>
  );
}
