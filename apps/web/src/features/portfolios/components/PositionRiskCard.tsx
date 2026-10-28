import { csvDecimal } from "@/shared/lib/csv";
import { ASSET_CLASS_LABELS } from "@/features/markets/utils/labels";
import { type ReferenceCurrency, formatAmount } from "@/shared/i18n/currencies";
import { formatNumber, formatRate } from "@/shared/i18n/format";
import type { PositionRiskResponse } from "@/shared/lib/api/generated/core-api";
import type { AssetClass } from "@/shared/lib/api/generated/market-engine";
import { Card } from "@/shared/ui/Card";
import { DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";

import { usePortfolioRisk } from "../hooks/usePortfolioRisk";
import { varTitle } from "../utils/risk";
import { CorrelationMatrix } from "./CorrelationMatrix";

const NOT_COMPUTABLE = "—";

function assetClassLabel(assetClass: string): string {
  return assetClass in ASSET_CLASS_LABELS
    ? ASSET_CLASS_LABELS[assetClass as AssetClass].singular
    : assetClass;
}

/**
 * Risque de chaque position (RSK-02) : part, volatilité, VaR, bêta ; duration et sensibilité aux
 * taux pour les obligations ; corrélations entre positions. Affichée dès qu'il y a une position.
 */
export function PositionRiskCard({
  portfolioId,
  currency,
}: {
  portfolioId: string;
  currency: ReferenceCurrency;
}) {
  const { risk } = usePortfolioRisk(portfolioId);
  if (risk === null || risk.positions.length === 0) {
    return null;
  }
  const title = varTitle(risk);
  const riskiest = [...risk.positions]
    .filter((position) => position.valueAtRisk !== null)
    .sort((first, second) => Number(second.valueAtRisk) - Number(first.valueAtRisk))[0];
  return (
    <Card
      title="Risque de chaque position"
      description="Chaque instrument détenu, sur la même période ; duration et sensibilité aux taux pour les obligations."
    >
      <div className="flex flex-col gap-6">
        <DataTable<PositionRiskResponse>
          caption="Risque de chaque position"
          rows={risk.positions}
          getRowId={(position) => position.symbol}
          csvFileName="risque-des-positions.csv"
          emptyState={
            <EmptyState
              title="Aucune position"
              description="Le portefeuille n'est qu'en liquidités."
            />
          }
          columns={[
            {
              key: "symbol",
              header: "Instrument",
              render: (position) => (
                <span className="flex flex-col">
                  <span className="font-medium">{position.symbol}</span>
                  <span className="text-xs text-text-muted">
                    {assetClassLabel(position.assetClass)}
                  </span>
                </span>
              ),
              sortValue: (position) => position.symbol,
              csvValue: (position) => position.symbol,
            },
            {
              key: "weight",
              header: "Part",
              isNumeric: true,
              render: (position) =>
                position.weight === null ? NOT_COMPUTABLE : formatRate(position.weight, 1),
              sortValue: (position) => position.weight ?? 0,
              csvValue: (position) => csvDecimal(position.weight),
            },
            {
              key: "volatility",
              header: "Volatilité annualisée",
              glossaryCode: "volatility",
              isNumeric: true,
              render: (position) =>
                position.annualizedVolatility === null
                  ? NOT_COMPUTABLE
                  : formatRate(position.annualizedVolatility, 1),
              sortValue: (position) => position.annualizedVolatility ?? 0,
              csvValue: (position) => csvDecimal(position.annualizedVolatility),
            },
            {
              key: "value-at-risk",
              header: title,
              glossaryCode: "value-at-risk",
              isNumeric: true,
              render: (position) =>
                position.valueAtRisk === null
                  ? NOT_COMPUTABLE
                  : formatAmount(position.valueAtRisk, currency),
              sortValue: (position) => Number(position.valueAtRisk ?? 0),
              csvValue: (position) => csvDecimal(position.valueAtRisk),
            },
            {
              key: "beta",
              header: "Bêta",
              glossaryCode: "beta",
              isNumeric: true,
              render: (position) =>
                position.beta === null ? NOT_COMPUTABLE : formatNumber(position.beta, 2),
              sortValue: (position) => position.beta ?? 0,
              csvValue: (position) => csvDecimal(position.beta),
            },
            {
              key: "duration",
              header: "Duration modifiée",
              glossaryCode: "duration",
              isNumeric: true,
              render: (position) =>
                position.modifiedDuration === null
                  ? NOT_COMPUTABLE
                  : formatNumber(position.modifiedDuration, 2),
              sortValue: (position) => position.modifiedDuration ?? 0,
              csvValue: (position) => csvDecimal(position.modifiedDuration),
            },
            {
              key: "rate-shock",
              header: "Taux +1 point",
              glossaryCode: "rate-sensitivity",
              isNumeric: true,
              render: (position) =>
                position.rateShockLoss === null
                  ? NOT_COMPUTABLE
                  : `−${formatAmount(position.rateShockLoss, currency)}`,
              sortValue: (position) => Number(position.rateShockLoss ?? 0),
              csvValue: (position) => csvDecimal(position.rateShockLoss),
            },
          ]}
        />
        {riskiest?.valueAtRisk != null && (
          <TakeawayLine>
            {`la position qui peut perdre le plus en une séance : ${riskiest.symbol} (${title} : ${formatAmount(riskiest.valueAtRisk, currency)}).`}
          </TakeawayLine>
        )}
        {risk.bondValue !== null &&
          risk.bondModifiedDuration !== null &&
          risk.bondRateShockLoss !== null && (
            <p className="text-sm text-text">
              Obligations : {formatAmount(risk.bondValue, currency)}, duration modifiée moyenne de{" "}
              {formatNumber(risk.bondModifiedDuration, 2)} ; si les taux montent d'un point, elles
              perdraient environ {formatAmount(risk.bondRateShockLoss, currency)}
              {risk.bondDv01 === null
                ? "."
                : ` (${formatAmount(risk.bondDv01, currency)} par point de base).`}
            </p>
          )}
        {risk.positions.length > 1 && (
          <CorrelationMatrix
            symbols={risk.positions.map((position) => position.symbol)}
            pairs={risk.correlations}
          />
        )}
      </div>
    </Card>
  );
}
