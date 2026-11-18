import { CircleAlert, CircleDot, Info } from "lucide-react";

import type { Importance } from "@/shared/lib/api/generated/risk-lab";
import { classNames } from "@/shared/lib/class-names";

const MARKS: Record<Importance, { label: string; Icon: typeof Info; className: string }> = {
  CRITICAL: { label: "Critique", Icon: CircleAlert, className: "text-loss-text" },
  IMPORTANT: { label: "Important", Icon: CircleDot, className: "text-warning-text" },
  INFORMATIVE: { label: "Informatif", Icon: Info, className: "text-text-muted" },
};

/**
 * Le repère d'importance d'un indicateur ou d'un terme (EXT-177) : une icône et un mot, jamais la
 * couleur seule. `isCompact` garde l'icône, le mot passe aux lecteurs d'écran.
 */
export function ImportanceMark({
  importance,
  isCompact = false,
}: {
  importance: Importance;
  isCompact?: boolean;
}) {
  const { label, Icon, className } = MARKS[importance];
  return (
    <span
      className={classNames("inline-flex items-center gap-1 text-xs font-medium", className)}
      title={isCompact ? label : undefined}
    >
      <Icon size={14} aria-hidden="true" />
      <span className={isCompact ? "sr-only" : undefined}>{label}</span>
    </span>
  );
}
