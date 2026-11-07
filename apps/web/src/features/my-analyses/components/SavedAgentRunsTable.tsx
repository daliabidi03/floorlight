import { Bot } from "lucide-react";
import { Link } from "react-router";

import { formatDateTime, formatPercent } from "@/shared/i18n/format";
import type { AgentRunSummaryResponse } from "@/shared/lib/api/generated/ai-service";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";

/** Les entraînements de l'agent (UI-09) : chacun se rouvre tel qu'il a été calculé. */
export function SavedAgentRunsTable({ runs }: { runs: AgentRunSummaryResponse[] }) {
  return (
    <DataTable<AgentRunSummaryResponse>
      caption="Mes entraînements de l'agent"
      rows={runs}
      getRowId={(run) => run.id}
      csvFileName="mes-agents.csv"
      emptyState={
        <EmptyState
          isCompact
          icon={<Bot size={24} aria-hidden="true" />}
          title="Aucun entraînement"
          description="Entraînez l'agent sur un instrument : son journal se retrouve ici."
          action={
            <ButtonLink to="/ai-agent" variant="secondary">
              Ouvrir l'agent IA
            </ButtonLink>
          }
        />
      }
      columns={[
        {
          key: "symbol",
          header: "Instrument",
          render: (run) => (
            <Link to={`/ai-agent?run=${run.id}`} className="font-numeric underline">
              {run.symbol}
            </Link>
          ),
        },
        { key: "algorithm", header: "Méthode", render: (run) => run.algorithm },
        {
          key: "return",
          header: "Rendement de l'agent",
          isNumeric: true,
          render: (run) => formatPercent(run.comparison[0]?.totalReturn ?? 0),
        },
        {
          key: "held",
          header: "Achat conservé",
          isNumeric: true,
          render: (run) => formatPercent(run.comparison[1]?.totalReturn ?? 0),
        },
        {
          key: "date",
          header: "Calculé le",
          render: (run) => formatDateTime(run.computedAt),
        },
      ]}
    />
  );
}
