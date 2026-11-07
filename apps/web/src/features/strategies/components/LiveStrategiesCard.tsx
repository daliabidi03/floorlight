import { Radio } from "lucide-react";

import { formatDate } from "@/shared/i18n/format";
import type { LiveStrategyResponse } from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";
import { Card } from "@/shared/ui/Card";
import { DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useLiveStrategies } from "../hooks/useLiveStrategies";
import { money } from "../utils/backtest-format";
import { LiveStrategyDetails } from "./LiveStrategyDetails";

const STATUS_LABELS: Record<LiveStrategyResponse["status"], string> = {
  RUNNING: "En marche",
  STOPPED: "Arrêtée",
};

/**
 * Mes stratégies en direct (EXT-16) : chaque ordre passe par le même chemin qu'un ordre manuel,
 * après la clôture, place ouverte. Chacune se suit et s'arrête à tout moment.
 */
export function LiveStrategiesCard() {
  const { strategies, error, retry } = useLiveStrategies();
  return (
    <Card
      title="Mes stratégies en direct"
      description="Elles décident à chaque clôture, avec les règles de leur backtest, et passent des ordres virtuels."
      headingLevel={3}
    >
      {strategies === null && error === null && <Skeleton className="h-32 w-full" />}
      {error !== null && <ErrorState message={toProblem(error).detail} onRetry={retry} />}
      {strategies !== null && (
        <DataTable<LiveStrategyResponse>
          caption="Mes stratégies en direct"
          hasCardsOnPhone
          rows={strategies}
          getRowId={(strategy) => strategy.id}
          emptyState={
            <EmptyState
              icon={<Radio size={24} aria-hidden="true" />}
              title="Aucune stratégie en direct"
              description="Après un backtest, branchez une stratégie sur un portefeuille."
            />
          }
          columns={[
            {
              key: "name",
              header: "Stratégie",
              render: (strategy) => strategy.name,
            },
            {
              key: "symbol",
              header: "Instrument",
              render: (strategy) => strategy.symbol,
            },
            {
              key: "capital",
              header: "Capital alloué",
              isNumeric: true,
              render: (strategy) => money(strategy.allocatedCapital, strategy.currency),
            },
            {
              key: "since",
              header: "Depuis le",
              render: (strategy) => formatDate(strategy.startedAt),
            },
            {
              key: "status",
              header: "État",
              render: (strategy) => STATUS_LABELS[strategy.status],
            },
            {
              key: "details",
              header: "Détail",
              render: (strategy) => <LiveStrategyDetails strategy={strategy} />,
            },
          ]}
        />
      )}
    </Card>
  );
}
