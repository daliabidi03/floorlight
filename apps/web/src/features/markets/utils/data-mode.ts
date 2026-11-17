import { CirclePause, TriangleAlert } from "lucide-react";

import type { MarketStatusResponse } from "@/shared/lib/api/generated/market-engine";
import { DATA_KIND_LABELS } from "@/shared/ui/data-kinds";

import { quoteDataKind } from "./labels";
import { interruptionExplanation } from "./real-delayed";

/** Le mode des données en un mot, pour la pastille de séance (EXT-132). */
export interface DataModeSummary {
  label: string;
  Icon: typeof CirclePause;
  /** `true` quand les prix ne sont plus vivants : fil interrompu ou arrêté. */
  isDegraded: boolean;
  /** Pourquoi, au survol ; `null` quand le libellé suffit. */
  reason: string | null;
}

/**
 * Le mode des données de toute la plateforme (CLAUDE.md §5) : le même ordre de lecture que le
 * badge du mode (`DataModeBadge`) — fil interrompu, fil arrêté, puis le mode lui-même.
 */
export function dataModeSummary(status: MarketStatusResponse, timezone: string): DataModeSummary {
  const interruption = interruptionExplanation(status.realDelayed, timezone);
  if (status.isFeedRunning && interruption !== null) {
    return { label: "Fil interrompu", Icon: TriangleAlert, isDegraded: true, reason: interruption };
  }
  if (!status.isFeedRunning) {
    return {
      label: "Prix figés",
      Icon: CirclePause,
      isDegraded: true,
      reason:
        "Le moteur de marché ne publie plus de prix : les derniers prix connus restent affichés.",
    };
  }
  const { label, Icon } = DATA_KIND_LABELS[quoteDataKind(status.source)];
  return { label, Icon, isDegraded: false, reason: null };
}
