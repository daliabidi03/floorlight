import { Activity } from "lucide-react";

/** L'effet de la valeur saisie, en une phrase, recalculé à chaque frappe (ADR-022 D11). */
export function EffectPreview({ text }: { text: string | null }) {
  if (text === null) {
    return null;
  }
  return (
    <p className="flex items-start gap-1.5 text-sm text-text">
      <Activity size={14} aria-hidden="true" className="mt-1 shrink-0 text-accent" />
      <span>
        <span className="text-text-muted">Effet : </span>
        {text}
      </span>
    </p>
  );
}
