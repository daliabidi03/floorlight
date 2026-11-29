import { CircleAlert, CircleCheck, CircleDot, Info, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";

/** Le sens d'un état : jamais porté par la seule couleur, toujours aussi par une icône et un mot. */
export type StatusTone = "positive" | "negative" | "warning" | "info" | "neutral";

const TONES: Record<StatusTone, { className: string; Icon: typeof Info }> = {
  positive: { className: "border-gain/50 text-gain-text", Icon: CircleCheck },
  negative: { className: "border-loss/50 text-loss-text", Icon: CircleAlert },
  warning: { className: "border-warning/50 text-warning-text", Icon: TriangleAlert },
  info: { className: "border-info/50 text-info-text", Icon: Info },
  neutral: { className: "border-border text-text-muted", Icon: CircleDot },
};

/**
 * Une pastille d'état (EXT-193, docs/02 §3) : « En séance », « Fragile », « Hors ligne »… L'icône et
 * le libellé disent l'état ; la couleur ne fait que le souligner (WCAG 1.4.1).
 */
export function StatusPill({ tone, children }: { tone: StatusTone; children: ReactNode }) {
  const { className, Icon } = TONES[tone];
  return (
    <span
      data-tone={tone}
      className={`inline-flex items-center gap-1 rounded-field border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${className}`}
    >
      <Icon size={12} aria-hidden="true" />
      {children}
    </span>
  );
}
