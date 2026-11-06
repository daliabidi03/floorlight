import { formatNumber, formatPoints, formatRate } from "@/shared/i18n/format";
import type { StressRunResponse } from "@/shared/lib/api/generated/risk-lab";
import { Card } from "@/shared/ui/Card";
import { DataBadge } from "@/shared/ui/DataBadge";
import { DataTable } from "@/shared/ui/DataTable";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";

import { millionsOfDinars } from "../utils/bank-format";
import { type TypeSummary, typeSummaries, typeTakeaway } from "../utils/stress-results";

const RATE_DIGITS = 1;

/** Conventionnelles et islamiques côte à côte (ST-RES-06, ST-BNK-02) : des moyennes par type. */
export function BankTypeComparison({ run }: { run: StressRunResponse }) {
  const summaries = typeSummaries(run);
  if (summaries.length === 0) {
    return null;
  }
  return (
    <Card
      title="Quel type de banque encaisse le mieux ?"
      actions={<DataBadge kind="simulated" />}
      description="Moyennes des banques de chaque type dans ce test."
      headingLevel={3}
    >
      <div className="flex flex-col gap-3">
        <TakeawayLine>{typeTakeaway(summaries)}</TakeawayLine>
        <DataTable<TypeSummary>
          caption="Comparaison par type de banque"
          rows={summaries}
          getRowId={(summary) => summary.value}
          emptyState={null}
          hasCardsOnPhone
          columns={[
            { key: "type", header: "Type", render: (summary) => summary.label },
            {
              key: "count",
              header: "Banques",
              isNumeric: true,
              render: (summary) => String(summary.bankCount),
            },
            {
              key: "change",
              header: "Variation de la solvabilité",
              isNumeric: true,
              render: (summary) => formatPoints(summary.solvencyChange, RATE_DIGITS),
            },
            {
              key: "lowest",
              header: "Solvabilité au plus bas",
              isNumeric: true,
              render: (summary) => formatRate(summary.lowestSolvency, RATE_DIGITS),
            },
            {
              key: "score",
              header: "Résilience",
              isNumeric: true,
              render: (summary) => `${formatNumber(summary.resilienceScore, 0)} / 100`,
            },
            {
              key: "absorbed",
              header: "Absorbé par les déposants",
              isNumeric: true,
              render: (summary) => millionsOfDinars(summary.absorbedByDepositors),
            },
          ]}
        />
      </div>
    </Card>
  );
}
