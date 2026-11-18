import { formatDateTime } from "@/shared/i18n/format";
import type { BankSummaryResponse, StressRunResponse } from "@/shared/lib/api/generated/risk-lab";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { DataBadge } from "@/shared/ui/DataBadge";
import { MoreDetails } from "@/shared/ui/MoreDetails";
import { Notice } from "@/shared/ui/Notice";

import { vulnerabilityAlert } from "../utils/stress-text";
import { BankStressCard } from "./BankStressCard";
import { SEVERITY_LABELS } from "../utils/analyses";
import { BankTypeComparison } from "./BankTypeComparison";
import { IndicatorTrajectories } from "./IndicatorTrajectories";
import { PublishPanel } from "./PublishPanel";
import { StressAnalyses } from "./StressAnalyses";
import { StressQuestions } from "./StressQuestions";
import { StressReportButton } from "./StressReportButton";
import { StressVerdict } from "./StressVerdict";

/**
 * Un stress test, tel qu'il a été calculé : chaque banque, et d'où viennent les chiffres. En
 * lecture seule (« Stress tests publiés », EXT-138) : ni publication, ni explications propres à
 * l'auteur ; le rapport vient de la route publiée.
 */
export function StressRunResult({
  run,
  banks,
  isPublished = false,
  isReadOnly = false,
}: {
  run: StressRunResponse;
  banks: BankSummaryResponse[];
  isPublished?: boolean;
  isReadOnly?: boolean;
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
          <span className="flex items-center gap-2">
            <span className="rounded-full border border-border px-2.5 py-0.5 text-xs text-text">
              Niveau {SEVERITY_LABELS[run.severity]}
            </span>
            <DataBadge kind="simulated" />
          </span>
        </div>
        <p className="text-text">{run.scenarioDescription}</p>
        <p className="text-sm text-text-muted">
          Calculé le {formatDateTime(run.computedAt, timezone)}.
        </p>
        <div className="mt-2 flex flex-col gap-3">
          <StressReportButton runId={run.id} name={run.scenarioName} isPublished={isReadOnly} />
          {!isReadOnly && <PublishPanel run={run} isPublished={isPublished} />}
        </div>
      </section>
      {alert !== null && (
        <Notice tone="warning" title="Alerte de vulnérabilité">
          {alert}
        </Notice>
      )}
      <StressAnalyses run={run} />
      <IndicatorTrajectories run={run} />
      <BankTypeComparison run={run} />
      {!isReadOnly && <StressQuestions run={run} banks={banks} />}
      {run.banks.map((bank) => (
        <BankStressCard key={bank.bankCode} bank={bank} baseYear={run.baseYear} years={run.years} />
      ))}
      <MoreDetails label="Méthode">
        <p className="text-sm text-text-muted">{run.method}</p>
      </MoreDetails>
    </div>
  );
}
