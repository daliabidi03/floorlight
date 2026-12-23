import { Link } from "react-router";

import { formatDateTime } from "@/shared/i18n/format";
import { ChangeValue } from "@/shared/ui/ChangeValue";
import type { AgentRunSummaryResponse } from "@/shared/lib/api/generated/ai-service";
import { classNames } from "@/shared/lib/class-names";
import { Card } from "@/shared/ui/Card";
import { EmptyState } from "@/shared/ui/EmptyState";

import { beatsReferences } from "../utils/agent-text";

/**
 * La navigation de l'agent (EXT-233) : ses entraînements, du plus récent au plus ancien, en liste
 * dense. Chacun dit son instrument, sa méthode, sa date et s'il a battu ses références ; un clic
 * l'ouvre au centre (`?run=`), comme depuis « Mes analyses ».
 */
export function AgentRunsNav({
  runs,
  chosenId,
}: {
  runs: AgentRunSummaryResponse[];
  chosenId: string | null;
}) {
  return (
    <Card isPanel title="Entraînements" headingLevel={2}>
      {runs.length === 0 ? (
        <EmptyState isCompact title="Aucun entraînement" description="Le premier apparaîtra ici." />
      ) : (
        <nav aria-label="Entraînements de l'agent">
          <ul className="flex max-h-[24rem] flex-col gap-1 overflow-y-auto">
            {runs.map((run) => {
              const isChosen = run.id === chosenId;
              const agent = run.comparison[0];
              return (
                <li key={run.id}>
                  <Link
                    to={`/ai-agent?run=${run.id}`}
                    aria-current={isChosen ? "page" : undefined}
                    className={classNames(
                      "flex flex-col gap-0.5 rounded-field border px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-accent",
                      isChosen
                        ? "border-accent bg-surface-2"
                        : "border-transparent hover:border-border hover:bg-surface-2",
                    )}
                  >
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="font-numeric font-medium text-text">
                        {run.symbol} · {run.algorithm}
                      </span>
                      {agent !== undefined && (
                        // Gain ou perte : signe, flèche et couleur (EXT-243, jury)
                        <ChangeValue ratio={agent.totalReturn} fractionDigits={1} />
                      )}
                    </span>
                    <span className="flex items-baseline justify-between gap-2 text-xs text-text-muted">
                      <span className="font-numeric">{formatDateTime(run.computedAt)}</span>
                      <span>
                        {beatsReferences(run.comparison)
                          ? "bat ses références"
                          : "sous sa référence"}
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      )}
    </Card>
  );
}
