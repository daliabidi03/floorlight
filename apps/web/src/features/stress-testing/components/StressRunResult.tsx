import { formatDateTime } from "@/shared/i18n/format";
import type { BankSummaryResponse, StressRunResponse } from "@/shared/lib/api/generated/risk-lab";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { DataBadge } from "@/shared/ui/DataBadge";
import { MoreDetails } from "@/shared/ui/MoreDetails";
import { Notice } from "@/shared/ui/Notice";

import { vulnerabilityAlert } from "../utils/stress-text";
import { BankStressCard } from "./BankStressCard";
import { BankTypeComparison } from "./BankTypeComparison";
import { IndicatorTrajectories } from "./IndicatorTrajectories";
import { StressQuestions } from "./StressQuestions";
import { StressReportButton } from "./StressReportButton";
import { StressVerdict } from "./StressVerdict";

/** Un stress test, tel qu'il a été calculé : chaque banque, et d'où viennent les chiffres. */
export function StressRunResult({
  run,
  banks,
}: {
  run: StressRunResponse;
  banks: BankSummaryResponse[];
}) {
  const timezone = usePreferencesStore((state) => state.timezone);
  const alert = vulnerabilityAlert(run.banks);
  return (
    <div className="flex flex-col gap-6">
      {/* Le verdict d'abord : on sait en un coup d'œil si chaque banque tient (EXT-91) */}
      <StressVerdict run={run} />
      <section aria-labelledby="scenario-joue" className="glass-pane flex flex-col gap-1 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="scenario-joue" className="text-lg">
            {run.scenarioName}
          </h2>
          <DataBadge kind="simulated" />
        </div>
        <p className="text-text">{run.scenarioDescription}</p>
        <p className="text-sm text-text-muted">
          Calculé le {formatDateTime(run.computedAt, timezone)}.
        </p>
        <div className="mt-2">
          <StressReportButton runId={run.id} name={run.scenarioName} />
        </div>
      </section>
      {alert !== null && (
        <Notice tone="warning" title="Alerte de vulnérabilité">
          {alert}
        </Notice>
      )}
      <IndicatorTrajectories run={run} />
      <BankTypeComparison run={run} />
      <StressQuestions run={run} banks={banks} />
      {run.banks.map((bank) => (
        <BankStressCard key={bank.bankCode} bank={bank} baseYear={run.baseYear} years={run.years} />
      ))}
      <MoreDetails label="Méthode">
        <p className="text-sm text-text-muted">{run.method}</p>
      </MoreDetails>
    </div>
  );
}
