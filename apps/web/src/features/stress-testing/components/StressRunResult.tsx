import { formatDateTime } from "@/shared/i18n/format";
import type { StressRunResponse } from "@/shared/lib/api/generated/risk-lab";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { MoreDetails } from "@/shared/ui/MoreDetails";

import { BankStressCard } from "./BankStressCard";
import { BankTypeComparison } from "./BankTypeComparison";
import { IndicatorTrajectories } from "./IndicatorTrajectories";
import { StressReportButton } from "./StressReportButton";

/** Un stress test, tel qu'il a été calculé : chaque banque, et d'où viennent les chiffres. */
export function StressRunResult({ run }: { run: StressRunResponse }) {
  const timezone = usePreferencesStore((state) => state.timezone);
  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="scenario-joue" className="glass-pane flex flex-col gap-1 p-6">
        <h2 id="scenario-joue" className="text-lg">
          {run.scenarioName}
        </h2>
        <p className="text-text">{run.scenarioDescription}</p>
        <p className="text-sm text-text-muted">
          Calculé le {formatDateTime(run.computedAt, timezone)}.
        </p>
        <div className="mt-2">
          <StressReportButton runId={run.id} name={run.scenarioName} />
        </div>
      </section>
      <IndicatorTrajectories run={run} />
      <BankTypeComparison run={run} />
      {run.banks.map((bank) => (
        <BankStressCard key={bank.bankCode} bank={bank} horizon={run.horizon} />
      ))}
      <MoreDetails label="Méthode">
        <p className="text-sm text-text-muted">{run.method}</p>
      </MoreDetails>
    </div>
  );
}
