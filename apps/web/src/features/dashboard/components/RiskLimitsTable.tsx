import { OctagonX, TriangleAlert } from "lucide-react";

import {
  LEVEL_LABELS,
  LIMIT_KIND_LABELS,
  limitTargetLabel,
  thresholdText,
} from "@/features/portfolios/utils/limit-labels";
import { formatRate } from "@/shared/i18n/format";
import type { CurrentLimitUsageResponse } from "@/shared/lib/api/generated/core-api";
import { classNames } from "@/shared/lib/class-names";

/** Les limites les plus sollicitées, comme les trois raisons du feu (F-RSK-11). */
const SHOWN_LIMITS = 3;

/** Une part au dixième (« 29,1 % ») ; la VaR, petite, au centième (« 0,41 % »). */
const SHARE_DECIMALS = 1;
const VAR_SHARE_DECIMALS = 2;

const LEVEL_STYLES = {
  WARNING: { className: "text-warning-text", Icon: TriangleAlert },
  BLOCKING: { className: "text-loss-text", Icon: OctagonX },
} as const;

/** « KO », « Actions », ou, pour la VaR, son niveau de confiance et son horizon (§ 9). */
function limitName(usage: CurrentLimitUsageResponse): string {
  // « 1 jour » ne se coupe jamais : à 390 px, « 1 » finissait seul sa ligne (EXT-211, 20/11/2026)
  return usage.kind === "MAX_DAILY_VAR"
    ? LIMIT_KIND_LABELS.MAX_DAILY_VAR.replace("1 jour", "1\u00a0jour")
    : limitTargetLabel(usage.kind, usage.subject);
}

/**
 * Les raisons du feu en chiffres (EXT-211) : pour chaque limite, sa part du moment et ses deux
 * seuils, sans phrase ; le dépassement se dit par la couleur, une icône et un texte lu à l'écran.
 */
export function RiskLimitsTable({ usages }: { usages: CurrentLimitUsageResponse[] }) {
  const shown = usages.slice(0, SHOWN_LIMITS);
  if (shown.length === 0) {
    return null;
  }
  return (
    <table className="w-full text-sm">
      <caption className="sr-only">Limites les plus sollicitées</caption>
      <thead>
        <tr className="border-b border-border text-left text-xs text-text-muted">
          <th scope="col" className="py-2 pr-3 font-normal">
            Limite
          </th>
          <th scope="col" className="py-2 pr-3 text-right font-normal">
            Part
          </th>
          <th scope="col" className="py-2 pr-3 text-right font-normal">
            Avertissement
          </th>
          <th scope="col" className="py-2 text-right font-normal">
            Blocage
          </th>
        </tr>
      </thead>
      <tbody>
        {shown.map((usage) => {
          const style = usage.level === "BELOW" ? null : LEVEL_STYLES[usage.level];
          return (
            <tr
              key={`${usage.kind}-${usage.subject ?? ""}`}
              className="border-b border-border last:border-b-0"
            >
              <th scope="row" className="py-2 pr-3 text-left font-normal text-text">
                {limitName(usage)}
              </th>
              <td
                className={classNames(
                  "py-2 pr-3 text-right font-numeric",
                  style?.className ?? "text-text",
                )}
              >
                <span className="inline-flex items-center gap-1">
                  {style !== null && <style.Icon size={14} aria-hidden="true" />}
                  {formatRate(
                    usage.share,
                    usage.kind === "MAX_DAILY_VAR" ? VAR_SHARE_DECIMALS : SHARE_DECIMALS,
                  )}
                  {style !== null && <span className="sr-only">, {LEVEL_LABELS[usage.level]}</span>}
                </span>
              </td>
              <td className="py-2 pr-3 text-right font-numeric text-text-muted">
                {usage.warningThreshold === null ? "—" : thresholdText(usage.warningThreshold)}
              </td>
              <td className="py-2 text-right font-numeric text-text-muted">
                {usage.blockingThreshold === null ? "—" : thresholdText(usage.blockingThreshold)}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
