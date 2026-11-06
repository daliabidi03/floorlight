import { CircleCheck, CircleX, TriangleAlert } from "lucide-react";

import type { Zone } from "@/shared/lib/api/generated/risk-lab";
import { classNames } from "@/shared/lib/class-names";

const ZONES: Record<Zone, { label: string; Icon: typeof CircleCheck; className: string }> = {
  GREEN: { label: "Verte", Icon: CircleCheck, className: "text-gain-text" },
  ORANGE: { label: "Orange", Icon: TriangleAlert, className: "text-warning-text" },
  RED: { label: "Rouge", Icon: CircleX, className: "text-loss-text" },
};

/** Une zone de vulnérabilité (ST-MDL-04) : l'icône et le mot, jamais la seule couleur. */
export function ZoneMark({ zone }: { zone: Zone }) {
  const { label, Icon, className } = ZONES[zone];
  return (
    <span className={classNames("inline-flex items-center gap-1 whitespace-nowrap", className)}>
      <Icon size={16} aria-hidden="true" />
      {label}
    </span>
  );
}
