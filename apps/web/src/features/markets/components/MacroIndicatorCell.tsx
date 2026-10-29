import { formatDate } from "@/shared/i18n/format";
import type { MacroIndicatorResponse } from "@/shared/lib/api/generated/market-engine";
import type { Trend } from "@/shared/lib/trend";
import { TrendIcon } from "@/shared/ui/TrendIcon";

import {
  formatMacroValue,
  formatPeriod,
  formatPeriodLong,
  formatPointChange,
  type MacroTrend,
  macroTrend,
} from "../utils/macro";

const TRENDS: Record<MacroTrend, Trend> = { up: "up", down: "down", stable: "flat" };

/**
 * Une case du tableau macroéconomique : dernier chiffre, écart avec le précédent (flèche et
 * signe, jamais la couleur seule) et période publiée ; pour un mois en cours relevé chaque jour,
 * le jour du dernier chiffre. Une hausse n'est ni bonne ni mauvaise en soi : pas de vert ni de
 * rouge.
 */
export function MacroIndicatorCell({
  indicator,
}: {
  indicator: MacroIndicatorResponse | undefined;
}) {
  if (indicator === undefined) {
    return (
      <td className="px-4 py-3 text-right text-text-muted">
        <span aria-hidden="true">—</span>
        <span className="sr-only">non publié</span>
      </td>
    );
  }
  const { kind, latest, previous, change } = indicator;
  const trend = change === null ? null : TRENDS[macroTrend(kind, change)];
  return (
    <td className="px-4 py-3 text-right align-top">
      <span className="block font-numeric text-base text-text">
        {formatMacroValue(kind, latest.value)}
      </span>
      {change !== null && trend !== null && (
        <span className="mt-0.5 flex items-center justify-end gap-1 font-numeric text-xs text-text">
          <TrendIcon trend={trend} />
          {formatPointChange(kind, change)}
          {previous !== null && (
            <span className="sr-only"> par rapport à {formatPeriodLong(previous.period)}</span>
          )}
        </span>
      )}
      <span className="mt-0.5 block text-xs text-text-muted">
        <span className="sr-only">Publié pour </span>
        {formatPeriod(latest.period)}
        {latest.observedOn !== null && (
          <span className="block">mois en cours, au {formatDate(latest.observedOn)}</span>
        )}
      </span>
    </td>
  );
}
