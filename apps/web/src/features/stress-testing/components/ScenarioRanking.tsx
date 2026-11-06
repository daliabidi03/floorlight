import { useState } from "react";

import { formatNumber } from "@/shared/i18n/format";
import type {
  BankSummaryResponse,
  RankedScenarioResponse,
} from "@/shared/lib/api/generated/risk-lab";
import { Card } from "@/shared/ui/Card";
import { DataBadge } from "@/shared/ui/DataBadge";
import { DataTable } from "@/shared/ui/DataTable";
import { ErrorState } from "@/shared/ui/ErrorState";
import { SelectField } from "@/shared/ui/SelectField";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useScenarioRanking } from "../hooks/useScenarios";

/** Les scénarios qui comptent pour une banque, et ce qu'ils lui font (ST-SCN-11). */
export function ScenarioRanking({ banks }: { banks: BankSummaryResponse[] }) {
  const [bankCode, setBankCode] = useState(banks[0]?.code ?? "");
  const { ranking, problem, retry } = useScenarioRanking(bankCode);
  return (
    <Card
      title="Quels scénarios comptent"
      actions={<DataBadge kind="simulated" />}
      description="Classés par sévérité pondérée par la plausibilité. L'indice de plausibilité compare les scénarios entre eux : ce n'est pas une probabilité."
    >
      <div className="flex flex-col gap-4">
        <SelectField
          label="Banque à examiner"
          value={bankCode}
          onChange={(event) => {
            setBankCode(event.target.value);
          }}
          options={banks.map((bank) => ({ value: bank.code, label: bank.name }))}
        />
        {ranking !== null && (
          <DataTable<RankedScenarioResponse>
            caption="Scénarios classés pour cette banque"
            rows={ranking}
            getRowId={(item) => item.code}
            emptyState={null}
            hasCardsOnPhone
            pageSize={8}
            columns={[
              { key: "name", header: "Scénario", render: (item) => item.name },
              {
                key: "severity",
                header: "Sévérité (points)",
                isNumeric: true,
                render: (item) => formatNumber(item.severity, 1),
              },
              {
                key: "plausibility",
                header: "Plausibilité",
                isNumeric: true,
                render: (item) => `${formatNumber(item.plausibility, 0)} / 100`,
              },
              {
                key: "consequence",
                header: "Conséquence",
                isSentence: true,
                render: (item) => <span className="text-sm">{item.consequence}</span>,
              },
            ]}
          />
        )}
        {problem !== null && (
          <ErrorState
            message={problem.detail}
            correlationId={problem.correlationId}
            onRetry={retry}
          />
        )}
        {ranking === null && problem === null && <Skeleton className="h-64 w-full" />}
      </div>
    </Card>
  );
}
