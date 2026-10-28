import { Ban, CircleCheck, CircleDashed, Clock3, TimerOff, TriangleAlert } from "lucide-react";

import type { OrderResponseStatus } from "@/shared/lib/api/generated/core-api";
import { classNames } from "@/shared/lib/class-names";

import { STATUS_LABELS } from "../utils/labels";

const STYLES: Record<OrderResponseStatus, { Icon: typeof Clock3; className: string }> = {
  PENDING: { Icon: Clock3, className: "border-warning text-warning-text" },
  PARTIALLY_FILLED: { Icon: CircleDashed, className: "border-warning text-warning-text" },
  FILLED: { Icon: CircleCheck, className: "border-gain text-gain-text" },
  CANCELLED: { Icon: Ban, className: "border-border text-text-muted" },
  REJECTED: { Icon: TriangleAlert, className: "border-loss text-loss-text" },
  EXPIRED: { Icon: TimerOff, className: "border-border text-text-muted" },
};

/** Statut d'un ordre : icône + texte, jamais la couleur seule (docs/02 §6). */
export function OrderStatusBadge({ status }: { status: OrderResponseStatus }) {
  const { Icon, className } = STYLES[status];
  return (
    <span
      className={classNames(
        "inline-flex items-center gap-1 rounded-field border px-2 py-0.5 text-xs font-medium whitespace-nowrap",
        className,
      )}
    >
      <Icon size={12} aria-hidden="true" />
      {STATUS_LABELS[status]}
    </span>
  );
}
