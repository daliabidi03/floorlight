import { MINOR_UNITS, type ReferenceCurrency } from "@/shared/i18n/currencies";
import { formatDate, formatPercent } from "@/shared/i18n/format";
import type { PeriodPerformanceResponse } from "@/shared/lib/api/generated/core-api";
import { classNames } from "@/shared/lib/class-names";
import { InfoBubble } from "@/shared/ui/InfoBubble";
import { AnimatedNumber } from "@/shared/ui/motion/AnimatedNumber";

import { signedAmount, spokenChange } from "../utils/dashboard-text";

/**
 * Variation du jour (UI-02, F-PRF-02) : montant et pourcentage signés, flèche ▲ ou ▼ et couleur
 * (jamais la couleur seule), depuis la clôture de la veille ou l'ouverture du portefeuille.
 */
export function DayChangeLine({
  change,
  currency,
}: {
  change: PeriodPerformanceResponse;
  currency: ReferenceCurrency;
}) {
  const ratio = change.portfolioReturn;
  const direction = ratio > 0 ? "up" : ratio < 0 ? "down" : "flat";
  const since = change.isSinceStart
    ? `depuis l'ouverture du portefeuille, le ${formatDate(change.startDay)}`
    : `depuis la clôture du ${formatDate(change.startDay)}`;
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
      <span
        className={classNames(
          "inline-flex items-center gap-1.5 font-numeric text-base font-medium",
          direction === "up" && "text-gain-text",
          direction === "down" && "text-loss-text",
          direction === "flat" && "text-text-muted",
        )}
      >
        <span aria-hidden="true">
          {direction === "up" ? "▲" : direction === "down" ? "▼" : "■"}
        </span>
        <span className="sr-only">{spokenChange(ratio)} :</span>
        <AnimatedNumber
          value={change.valueChange}
          format={(value) => signedAmount(value, currency)}
          decimals={MINOR_UNITS[currency]}
        />
        <span>({formatPercent(ratio, 2)})</span>
      </span>
      <span className="flex items-center gap-1 text-text-muted">
        {since}
        <InfoBubble code="portfolio-day-change" label="Variation du jour" />
      </span>
    </p>
  );
}
