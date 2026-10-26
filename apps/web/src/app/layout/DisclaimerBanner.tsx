import { Info } from "lucide-react";

/** Avertissement toujours visible (NFR-10). */
export function DisclaimerBanner() {
  return (
    <p
      role="note"
      className="flex items-center justify-center gap-2 border-b border-border bg-surface-2 px-4 py-1.5 text-center text-xs text-text-muted"
    >
      <Info size={14} aria-hidden="true" className="shrink-0" />
      Simulateur éducatif — aucun conseil en investissement. Toutes les opérations sont virtuelles.
    </p>
  );
}
