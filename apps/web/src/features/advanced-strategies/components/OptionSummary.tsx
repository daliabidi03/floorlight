import type { CurrencyCode } from "@/shared/i18n/format";
import type { OptionStrategyEvaluationResponse } from "@/shared/lib/api/generated/market-engine";
import { KpiCard } from "@/shared/ui/KpiCard";

import { breakevensText, limitText, setupCostText } from "../utils/option-text";

/** Les quatre chiffres d'une stratégie à l'échéance : ce qu'elle coûte, ses extrêmes, ses seuils. */
export function OptionSummary({ result }: { result: OptionStrategyEvaluationResponse }) {
  const currency = result.currency as CurrencyCode;
  return (
    <div data-audit-content="" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <KpiCard
        label="Mise en place"
        glossaryCode="option-premium"
        value={setupCostText(result.setupCost, currency)}
      />
      <KpiCard label="Perte maximale" value={limitText(result.maxLoss, currency)} />
      <KpiCard label="Gain maximal" value={limitText(result.maxGain, currency)} />
      <KpiCard
        label="Seuil de rentabilité"
        glossaryCode="breakeven-price"
        value={breakevensText(result.breakevens, currency)}
      />
    </div>
  );
}
