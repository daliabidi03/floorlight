import { formatPoints } from "@/shared/i18n/format";
import type { LiveGapResponse } from "@/shared/lib/api/generated/core-api";

const ACTION_LABELS: Record<string, string> = {
  BUY: "Achat",
  SELL: "Vente",
  HOLD: "Rien",
};

export function actionLabel(action: string): string {
  return ACTION_LABELS[action] ?? action;
}

/** L'écart à la marche réelle, en points : « +1,2 point », « -0,8 point ». */
export function gapSentence(gap: LiveGapResponse): string {
  const points = formatPoints(gap.gap, 1);
  if (gap.gap === 0) {
    return "La marche réelle suit exactement le backtest de la même période.";
  }
  return gap.gap > 0
    ? `La marche réelle fait ${points} de mieux que le backtest de la même période.`
    : `La marche réelle fait ${points.replace("-", "").replace("\u2212", "")} de moins que le backtest de la même période.`;
}
