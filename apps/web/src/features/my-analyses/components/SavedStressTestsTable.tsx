import { resultsPath } from "@/features/stress-testing/utils/launch-steps";
import { Link } from "react-router";

import { StressReportButton } from "@/features/stress-testing/components/StressReportButton";
import { formatDateTime } from "@/shared/i18n/format";
import type { StressRunSummaryResponse } from "@/shared/lib/api/generated/risk-lab";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";
import { yearSpan } from "@/features/stress-testing/utils/stress-results";

/** Mes stress tests (UI-09) : chacun se rouvre tel qu'il a été calculé, ou part en PDF. */
export function SavedStressTestsTable({ runs }: { runs: StressRunSummaryResponse[] }) {
  return (
    <DataTable<StressRunSummaryResponse>
      caption="Mes stress tests"
      rows={runs}
      getRowId={(run) => run.id}
      csvFileName="mes-stress-tests.csv"
      emptyState={
        <EmptyState
          isCompact
          image="chambre-forte-1967"
          title="Aucun stress test"
          description="Lancez un scénario sur le panel de banques : le résultat se retrouve ici."
          action={
            <ButtonLink to="/stress-testing" variant="secondary">
              Ouvrir le stress testing
            </ButtonLink>
          }
        />
      }
      columns={[
        {
          key: "scenario",
          header: "Scénario",
          render: (run) => (
            <Link to={resultsPath(run.id)} className="underline">
              {run.scenarioName}
            </Link>
          ),
        },
        {
          key: "horizon",
          header: "Années",
          // Les vraies années du scénario (EXT-70) : « 2025 », « 2025 à 2027 »
          render: (run) => yearSpan(run.years),
        },
        { key: "date", header: "Calculé le", render: (run) => formatDateTime(run.computedAt) },
        {
          key: "report",
          header: "Rapport",
          render: (run) => <StressReportButton runId={run.id} name={run.scenarioName} />,
        },
      ]}
    />
  );
}
