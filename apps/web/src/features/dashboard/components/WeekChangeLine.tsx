import { type ReferenceCurrency } from "@/shared/i18n/currencies";
import { formatPercent } from "@/shared/i18n/format";
import type { PeriodPerformanceResponse } from "@/shared/lib/api/generated/core-api";
import { classNames } from "@/shared/lib/class-names";
import { trendOf } from "@/shared/lib/trend";
import { TrendIcon } from "@/shared/ui/TrendIcon";

import { signedAmount, spokenChange } from "../utils/dashboard-text";

/**
 * Variation sur une semaine, à côté de la mini-courbe (EXT-68) : la période « 1 semaine » de la
 * performance (F-PRF-02), ramenée à la valeur en direct comme celle du jour ; « depuis
 * l'ouverture » si le portefeuille a moins d'une semaine.
 */
export function WeekChangeLine({
  week,
  currency,
}: {
  week: PeriodPerformanceResponse;
  currency: ReferenceCurrency;
}) {
  const direction = trendOf(week.portfolioReturn);
  return (
    <p className="flex flex-wrap items-center gap-x-1.5 text-sm">
      <span className="text-text-muted">
        {week.isSinceStart ? "Depuis l'ouverture" : "Sur une semaine"}
      </span>
      <span
        className={classNames(
          "inline-flex items-center gap-1 font-numeric font-medium",
          direction === "up" && "text-gain-text",
          direction === "down" && "text-loss-text",
          direction === "flat" && "text-text-muted",
        )}
      >
        <TrendIcon trend={direction} size={14} />
        <span className="sr-only">, {spokenChange(week.portfolioReturn)} :</span>
        {signedAmount(week.valueChange, currency)} ({formatPercent(week.portfolioReturn, 2)})
      </span>
    </p>
  );
}
