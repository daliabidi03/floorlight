import { formatDateTime } from "@/shared/i18n/format";
import type { StressRunResponse } from "@/shared/lib/api/generated/risk-lab";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { DataBadge } from "@/shared/ui/DataBadge";
import { MoreDetails } from "@/shared/ui/MoreDetails";
import { Notice } from "@/shared/ui/Notice";

import { SEVERITY_LABELS } from "../utils/analyses";
import { vulnerabilityAlert } from "../utils/stress-text";
import { BankStressCard } from "./BankStressCard";
import { PublishPanel } from "./PublishPanel";

/**
 * Les résultats complets d'un stress test, tels qu'il a été calculé (onglet de « Données
 * détaillées », EXT-223) : le scénario joué et sa publication, l'alerte de vulnérabilité, chaque
 * banque avant et après, et la méthode. Le rapport PDF est dans l'en-tête du terminal. En lecture
 * seule (« Stress tests publiés », EXT-138) : pas de publication.
 */
export function StressRunResult({
  run,
  isPublished = false,
  isReadOnly = false,
}: {
  run: StressRunResponse;
  isPublished?: boolean;
  isReadOnly?: boolean;
}) {
  const timezone = usePreferencesStore((state) => state.timezone);
  const alert = vulnerabilityAlert(run.banks);
  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="scenario-joue" className="glass-pane flex flex-col gap-1 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 id="scenario-joue" className="text-lg">
            {run.scenarioName}
          </h3>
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
        {!isReadOnly && (
          <div className="mt-2">
            <PublishPanel run={run} isPublished={isPublished} />
          </div>
        )}
      </section>
      {alert !== null && (
        <Notice tone="warning" title="Alerte de vulnérabilité">
          {alert}
        </Notice>
      )}
      {run.banks.map((bank) => (
        <BankStressCard key={bank.bankCode} bank={bank} baseYear={run.baseYear} years={run.years} />
      ))}
      <MoreDetails label="Méthode">
        <p className="text-sm text-text-muted">{run.method}</p>
      </MoreDetails>
    </div>
  );
}
