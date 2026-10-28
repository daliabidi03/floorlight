import { formatAmount, type ReferenceCurrency } from "@/shared/i18n/currencies";
import { formatDateTime, formatRate } from "@/shared/i18n/format";
import type { RiskSnapshotResponse } from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";
import { Card } from "@/shared/ui/Card";
import { DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";

import { useRiskSnapshots } from "../hooks/useRiskSnapshots";
import { changeText, lastOrderTakeaway, orderLabel } from "../utils/risk-snapshot";

const SHARE_DECIMALS = 1;

function share(value: string): string {
  return formatRate(value, SHARE_DECIMALS);
}

/**
 * Effet des dernières exécutions sur le risque (RSK-04) : le portefeuille juste avant et juste
 * après chacune, mesuré par le serveur ; la liste se met à jour dès qu'une mesure est prête.
 */
export function RiskSnapshotsCard({
  portfolioId,
  currency,
}: {
  portfolioId: string;
  currency: ReferenceCurrency;
}) {
  const { snapshots, isLoading, error, retry } = useRiskSnapshots(portfolioId);
  const problem = error === null ? null : toProblem(error);
  const latest = snapshots?.[0];
  return (
    <Card
      title="Effet de vos derniers ordres"
      description="Le portefeuille juste avant et juste après chaque exécution, mesuré dès qu'elle est validée, aux cours du moment de la mesure."
    >
      {isLoading && <Skeleton className="h-32 w-full" />}
      {problem !== null && (
        <ErrorState
          message={problem.detail}
          correlationId={problem.correlationId}
          onRetry={retry}
        />
      )}
      {snapshots !== null && (
        <>
          <DataTable<RiskSnapshotResponse>
            caption="Effet des dernières exécutions sur le risque"
            rows={snapshots}
            getRowId={(snapshot) => snapshot.executionId}
            emptyState={
              <EmptyState
                title="Aucun ordre exécuté"
                description="Après chaque exécution, vous verrez ici le risque du portefeuille juste avant et juste après."
              />
            }
            columns={[
              {
                key: "execution",
                header: "Exécution",
                sortValue: (snapshot) => snapshot.executedAt,
                render: (snapshot) => (
                  <>
                    <span className="block">{orderLabel(snapshot)}</span>
                    <span className="block text-xs text-text-muted">
                      {formatDateTime(snapshot.executedAt)}
                    </span>
                  </>
                ),
              },
              {
                key: "exposure",
                header: "Part sur les marchés",
                glossaryCode: "market-exposure",
                isNumeric: true,
                render: (snapshot) => changeText(snapshot, snapshot.exposure, share),
              },
              {
                key: "weight",
                header: "Poids de l'instrument",
                isNumeric: true,
                render: (snapshot) => changeText(snapshot, snapshot.weight, share),
              },
              {
                key: "var",
                header: "VaR 95 % à 1 jour",
                glossaryCode: "value-at-risk",
                isNumeric: true,
                render: (snapshot) =>
                  changeText(snapshot, snapshot.varAmount, (amount) =>
                    formatAmount(amount, currency),
                  ),
              },
              {
                key: "volatility",
                header: "Volatilité annualisée",
                glossaryCode: "volatility",
                isNumeric: true,
                render: (snapshot) => changeText(snapshot, snapshot.volatility, share),
              },
              {
                key: "diversification",
                header: "Diversification (sur 100)",
                glossaryCode: "diversification-score",
                isNumeric: true,
                render: (snapshot) => changeText(snapshot, snapshot.diversification, String),
              },
            ]}
          />
          {latest !== undefined && (
            <TakeawayLine>{lastOrderTakeaway(latest, currency)}</TakeawayLine>
          )}
        </>
      )}
    </Card>
  );
}
