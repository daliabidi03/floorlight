import { Calculator, CircleCheck, CircleX, FileDown, TriangleAlert } from "lucide-react";

import type { SourceState } from "@/shared/lib/api/generated/market-engine";
import { classNames } from "@/shared/lib/class-names";

const STATES: Record<SourceState, { label: string; Icon: typeof CircleCheck; className: string }> =
  {
    UP_TO_DATE: { label: "À jour", Icon: CircleCheck, className: "text-gain-text" },
    LATE: { label: "En retard", Icon: TriangleAlert, className: "text-warning-text" },
    NEVER: { label: "Jamais relevée", Icon: CircleX, className: "text-loss-text" },
    IMPORT: { label: "Import ponctuel", Icon: FileDown, className: "text-text-muted" },
    INTERNAL: { label: "Calcul interne", Icon: Calculator, className: "text-text-muted" },
  };

/** L'état d'une source se lit à l'icône et au mot, jamais à la seule couleur. */
export function SourceStateMark({ state }: { state: SourceState }) {
  const { label, Icon, className } = STATES[state];
  return (
    <span className={classNames("inline-flex items-center gap-1 whitespace-nowrap", className)}>
      <Icon size={14} aria-hidden="true" />
      {label}
    </span>
  );
}
