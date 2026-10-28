import { csvDecimal } from "@/shared/lib/csv";
import { type ReferenceCurrency, formatAmount } from "@/shared/i18n/currencies";
import { formatRate } from "@/shared/i18n/format";
import type { LossResponse, PortfolioRiskResponse } from "@/shared/lib/api/generated/core-api";
import { DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";
import { TermLabel } from "@/shared/ui/TermLabel";

import { VAR_METHODS, varTitle } from "../utils/risk";

/** La VaR et l'Expected Shortfall par les trois méthodes (RSK-02, F-RSK-02 à 04). */
export function RiskLossTable({
  risk,
  currency,
}: {
  risk: PortfolioRiskResponse;
  currency: ReferenceCurrency;
}) {
  const title = varTitle(risk);
  return (
    <DataTable<LossResponse>
      caption={`${title} et Expected Shortfall, par méthode`}
      rows={risk.losses}
      getRowId={(loss) => loss.method}
      csvFileName="var-du-portefeuille.csv"
      emptyState={
        <EmptyState
          title="Aucune VaR"
          description="La VaR apparaîtra dès que l'historique commun de vos instruments sera assez long."
        />
      }
      columns={[
        {
          key: "method",
          header: "Méthode",
          render: (loss) => (
            <span className="flex flex-col">
              <TermLabel
                label={VAR_METHODS[loss.method].label}
                code={VAR_METHODS[loss.method].glossaryCode}
              />
              <span className="text-xs text-text-muted">{VAR_METHODS[loss.method].basis}</span>
            </span>
          ),
          csvValue: (loss) => VAR_METHODS[loss.method].label,
        },
        {
          key: "value-at-risk",
          header: title,
          glossaryCode: "value-at-risk",
          isNumeric: true,
          render: (loss) => (
            <span className="flex flex-col">
              {formatAmount(loss.valueAtRisk, currency)}
              <span className="text-xs text-text-muted">
                {formatRate(loss.valueAtRiskRatio, 2)} de la valeur
              </span>
            </span>
          ),
          sortValue: (loss) => loss.valueAtRiskRatio,
          csvValue: (loss) => csvDecimal(loss.valueAtRisk),
        },
        {
          key: "expected-shortfall",
          header: "Expected Shortfall",
          glossaryCode: "expected-shortfall",
          isNumeric: true,
          render: (loss) => (
            <span className="flex flex-col">
              {formatAmount(loss.expectedShortfall, currency)}
              <span className="text-xs text-text-muted">
                {formatRate(loss.expectedShortfallRatio, 2)} de la valeur
              </span>
            </span>
          ),
          sortValue: (loss) => loss.expectedShortfallRatio,
          csvValue: (loss) => csvDecimal(loss.expectedShortfall),
        },
      ]}
    />
  );
}
