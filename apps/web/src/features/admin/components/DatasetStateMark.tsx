import { Ban, CircleCheck, CircleX, TriangleAlert } from "lucide-react";

import type { DatasetState } from "@/shared/lib/api/generated/ai-service";
import { classNames } from "@/shared/lib/class-names";

const STATES: Record<DatasetState, { label: string; Icon: typeof CircleCheck; className: string }> =
  {
    READY: { label: "Prêt", Icon: CircleCheck, className: "text-gain-text" },
    TO_CHECK: { label: "À vérifier", Icon: TriangleAlert, className: "text-warning-text" },
    UNAVAILABLE: { label: "Indisponible", Icon: CircleX, className: "text-loss-text" },
    EXCLUDED: { label: "Écarté", Icon: Ban, className: "text-text-muted" },
  };

/** L'état d'un jeu se lit à l'icône et au mot, jamais à la seule couleur. */
export function DatasetStateMark({ state }: { state: DatasetState }) {
  const { label, Icon, className } = STATES[state];
  return (
    <span className={classNames("inline-flex items-center gap-1 whitespace-nowrap", className)}>
      <Icon size={16} aria-hidden="true" />
      {label}
    </span>
  );
}
