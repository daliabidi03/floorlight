import { type ReferenceCurrency, formatAmount } from "@/shared/i18n/currencies";
import { formatNumber, formatPercent, formatRate } from "@/shared/i18n/format";
import type { PortfolioRiskResponse } from "@/shared/lib/api/generated/core-api";
import { KpiCard } from "@/shared/ui/KpiCard";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";

import { historicalLoss, summarizeRisk, varTitle } from "../utils/risk";
import { DiversificationPanel } from "./DiversificationPanel";
import { RiskLossTable } from "./RiskLossTable";
import { RiskMethodNote } from "./RiskMethodNote";
import { RiskValue } from "./RiskValue";

function ratioOrNull(value: number | null, format: (ratio: number) => string): string | null {
  return value === null ? null : format(value);
}

/**
 * Indicateurs de risque et de performance (UI-08) : les quatre essentiels en haut, les autres
 * dessous, chacun avec sa bulle d'explication ; puis la VaR par méthode.
 */
export function RiskOverview({
  risk,
  currency,
}: {
  risk: PortfolioRiskResponse;
  currency: ReferenceCurrency;
}) {
  const loss = historicalLoss(risk);
  const shortfall = loss === undefined ? null : formatAmount(loss.expectedShortfall, currency);
  const exposure = risk.exposure;
  const riskFreeDetail = `taux sans risque ${formatRate(risk.riskFreeRate ?? 0, 2)}`;
  return (
    <div className="flex flex-col gap-6">
      <section aria-label="Indicateurs de risque essentiels">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard
            label={`${varTitle(risk)} (historique)`}
            glossaryCode="value-at-risk"
            value={loss === undefined ? "non calculable" : formatAmount(loss.valueAtRisk, currency)}
          />
          <KpiCard
            label="Volatilité annualisée"
            glossaryCode="volatility"
            value={
              ratioOrNull(risk.annualizedVolatility, (ratio) => formatRate(ratio, 1)) ??
              "non calculable"
            }
          />
          <KpiCard
            label="Drawdown maximal"
            glossaryCode="max-drawdown"
            value={
              ratioOrNull(risk.maxDrawdown, (ratio) => formatRate(ratio, 1)) ?? "non calculable"
            }
          />
          <KpiCard
            label="Exposition"
            glossaryCode="market-exposure"
            value={
              ratioOrNull(exposure.grossExposure, (ratio) => formatRate(ratio, 1)) ??
              "non calculable"
            }
          />
        </div>
      </section>
      <dl className="grid grid-cols-1 gap-x-8 sm:grid-cols-2 xl:grid-cols-3">
        <RiskValue
          label="Rendement sur la période"
          glossaryCode="period-return"
          value={ratioOrNull(risk.periodReturn, (ratio) => formatPercent(ratio, 1))}
          detail="composition d'aujourd'hui"
        />
        <RiskValue
          label="Ratio de Sharpe"
          glossaryCode="sharpe-ratio"
          value={ratioOrNull(risk.sharpeRatio, (ratio) => formatNumber(ratio, 2))}
          detail={riskFreeDetail}
        />
        <RiskValue
          label="Ratio de Sortino"
          glossaryCode="sortino-ratio"
          value={ratioOrNull(risk.sortinoRatio, (ratio) => formatNumber(ratio, 2))}
          detail={riskFreeDetail}
        />
        <RiskValue
          label="Bêta"
          glossaryCode="beta"
          value={ratioOrNull(risk.beta, (ratio) => formatNumber(ratio, 2))}
          detail={`face au ${risk.benchmark.name}`}
        />
        <RiskValue
          label="Expected Shortfall (historique)"
          glossaryCode="expected-shortfall"
          value={shortfall}
          detail={
            loss === undefined
              ? undefined
              : `${formatRate(loss.expectedShortfallRatio, 2)} de la valeur`
          }
        />
        <RiskValue
          label="Concentration (HHI)"
          glossaryCode="concentration-index"
          value={ratioOrNull(exposure.herfindahlIndex, (index) => formatNumber(index, 2))}
          detail={
            exposure.effectivePositions === null
              ? undefined
              : `≈ ${formatNumber(exposure.effectivePositions, 1)} positions de même taille`
          }
        />
      </dl>
      <RiskLossTable risk={risk} currency={currency} />
      <TakeawayLine>{summarizeRisk(risk, currency)}</TakeawayLine>
      <DiversificationPanel risk={risk} />
      <RiskMethodNote risk={risk} currency={currency} />
    </div>
  );
}
