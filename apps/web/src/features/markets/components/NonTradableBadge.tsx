import { Ban } from "lucide-react";

/** Instrument suivi mais pas négociable (un indice) : icône + texte, jamais la couleur seule. */
export function NonTradableBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-field border border-border px-2 py-0.5 text-xs font-medium whitespace-nowrap text-text-muted">
      <Ban size={12} aria-hidden="true" />
      Non négociable
    </span>
  );
}
