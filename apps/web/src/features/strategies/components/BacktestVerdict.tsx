import { AlertTriangle, CheckCircle2 } from "lucide-react";

import type { StrategyResultResponse } from "@/shared/lib/api/generated/market-engine";
import { classNames } from "@/shared/lib/class-names";

import { beatsBuyAndHold, comparisonTakeaway } from "../utils/backtest-text";

/**
 * La réponse à la question de la page (EXT-250) : une stratégie a-t-elle fait mieux que la
 * référence simple ? Oui ou non en grand, puis la phrase chiffrée. Sans référence ou sans
 * stratégie active, la phrase seule : aucun verdict n'est inventé.
 */
export function BacktestVerdict({ strategies }: { strategies: StrategyResultResponse[] }) {
  const isBetter = beatsBuyAndHold(strategies);
  const Icon = isBetter === true ? CheckCircle2 : AlertTriangle;
  return (
    <div className="flex flex-col gap-1.5">
      {isBetter !== null && (
        <>
          <h3 className="text-sm font-semibold text-text">
            Une stratégie a-t-elle fait mieux qu&apos;acheter et garder ?
          </h3>
          <p
            className={classNames(
              "flex items-center gap-2 text-2xl font-semibold",
              isBetter ? "text-gain-text" : "text-warning-text",
            )}
          >
            <Icon size={24} aria-hidden="true" className="shrink-0" />
            {isBetter ? "Oui, sur cette période" : "Non, pas sur cette période"}
          </p>
        </>
      )}
      <p className="text-base text-text">{comparisonTakeaway(strategies)}</p>
    </div>
  );
}
