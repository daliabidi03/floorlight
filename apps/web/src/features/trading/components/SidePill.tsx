import { ArrowDownRight, ArrowUpRight } from "lucide-react";

import { classNames } from "@/shared/lib/class-names";

import { SIDE_LABELS } from "../utils/labels";

/**
 * Achat ou vente (EXT-227, EXT-229) : la flèche, le mot et la couleur, jamais la couleur seule. Le
 * même repère dans les ordres du Trader et dans le registre de l'historique.
 */
export function SidePill({ side }: { side: keyof typeof SIDE_LABELS }) {
  const isBuy = side === "BUY";
  return (
    <span
      className={classNames(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap",
        isBuy ? "border-gain/40 text-gain-text" : "border-loss/40 text-loss-text",
      )}
    >
      {isBuy ? (
        <ArrowUpRight size={14} aria-hidden="true" />
      ) : (
        <ArrowDownRight size={14} aria-hidden="true" />
      )}
      {SIDE_LABELS[side]}
    </span>
  );
}
