import { CircleDot, CircleOff, Hourglass } from "lucide-react";

import type { SessionState } from "@/shared/lib/api/generated/market-engine";
import { classNames } from "@/shared/lib/class-names";

import { SESSION_STATE_LABELS } from "../utils/labels";

const STYLES: Record<SessionState, { Icon: typeof CircleDot; className: string }> = {
  // Ouvert : vif sans être vert, le vert reste réservé aux gains affichés juste à côté
  OPEN: { Icon: CircleDot, className: "border-text-muted text-text" },
  PRE_OPEN: { Icon: Hourglass, className: "border-warning text-warning-text" },
  CLOSED: { Icon: CircleOff, className: "border-border text-text-muted" },
};

/** État d'une place de cotation : icône + texte, jamais la couleur seule (docs/02 §6, règle 6). */
export function SessionStateBadge({ state }: { state: SessionState }) {
  const { Icon, className } = STYLES[state];
  return (
    <span
      className={classNames(
        "inline-flex items-center gap-1 rounded-field border px-2 py-0.5 text-xs font-medium whitespace-nowrap",
        className,
      )}
    >
      <Icon size={12} aria-hidden="true" />
      {SESSION_STATE_LABELS[state]}
    </span>
  );
}
