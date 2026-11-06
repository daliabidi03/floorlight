import { formatDateTime, formatPercent } from "@/shared/i18n/format";
import { useListRecentAgentRuns } from "@/shared/lib/api/generated/ai-service";
import type { AgentRunSummaryResponse } from "@/shared/lib/api/generated/ai-service";
import { toProblem } from "@/shared/lib/api/problem";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { Card } from "@/shared/ui/Card";
import { DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

const AGENT = "AGENT";
const BUY_AND_HOLD = "BUY_AND_HOLD";

function returnOf(run: AgentRunSummaryResponse, code: string): string {
  const line = run.comparison.find((item) => item.code === code);
  return line === undefined ? "" : formatPercent(line.totalReturn);
}

/**
 * Les entraînements de l'agent (ADM-07) : chacun appartient à son auteur et reste figé, il n'y a ni
 * version active ni activation. L'administrateur voit ce qui a été appris, sur quoi, et avec quoi.
 */
export function AgentRunsCard() {
  const query = useListRecentAgentRuns();
  const timezone = usePreferencesStore((state) => state.timezone);
  const runs = query.data?.status === 200 ? query.data.data : null;
  const problem = query.error === null ? null : toProblem(query.error);
  return (
    <Card
      title="Agent de trading"
      description="Les 20 derniers entraînements. Chacun appartient à son auteur et reste figé."
    >
      {runs !== null && (
        <DataTable<AgentRunSummaryResponse>
          caption="Derniers entraînements de l'agent"
          rows={runs}
          getRowId={(run) => run.id}
          hasCardsOnPhone
          emptyState={
            <EmptyState
              title="Aucun entraînement"
              isCompact
              description="Les entraînements des clients apparaîtront ici."
            />
          }
          columns={[
            { key: "symbol", header: "Instrument", render: (run) => run.symbol },
            { key: "algorithm", header: "Méthode", render: (run) => run.algorithm },
            {
              key: "date",
              header: "Entraîné le",
              render: (run) => formatDateTime(run.computedAt, timezone),
            },
            {
              key: "agent",
              header: "Rendement de l'agent",
              isNumeric: true,
              render: (run) => returnOf(run, AGENT),
            },
            {
              key: "held",
              header: "Achat conservé",
              isNumeric: true,
              render: (run) => returnOf(run, BUY_AND_HOLD),
            },
            {
              key: "reproduction",
              header: "Graine et pas",
              isNumeric: true,
              render: (run) => `${String(run.seed)}, ${String(run.trainingSteps)}`,
            },
          ]}
        />
      )}
      {problem !== null && (
        <ErrorState
          message={problem.detail}
          correlationId={problem.correlationId}
          onRetry={() => void query.refetch()}
        />
      )}
      {runs === null && problem === null && <Skeleton className="h-32 w-full" />}
    </Card>
  );
}
