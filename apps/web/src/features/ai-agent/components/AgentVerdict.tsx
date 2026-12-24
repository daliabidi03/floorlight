import { AlertTriangle, CheckCircle2 } from "lucide-react";

import { formatPercent } from "@/shared/i18n/format";
import type { AgentRunResponse } from "@/shared/lib/api/generated/ai-service";
import { classNames } from "@/shared/lib/class-names";

import {
  beatsReferences,
  comparisonLabel,
  comparisonTakeaway,
  noTradeReason,
} from "../utils/agent-text";

/**
 * La réponse à la question de la page (EXT-250) : l'agent a-t-il fait mieux que ses références ? Oui
 * ou non en grand, la phrase qui le dit, puis les trois rendements côte à côte, la même période
 * pour chacun. Aucune promesse : un seul test, sur le passé.
 */
export function AgentVerdict({ run }: { run: AgentRunResponse }) {
  const isBetter = beatsReferences(run.comparison);
  const takeaway = comparisonTakeaway(run.comparison);
  const inactivity = noTradeReason(run.comparison);
  const Icon = isBetter ? CheckCircle2 : AlertTriangle;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <p
          className={classNames(
            "flex items-center gap-2 text-2xl font-semibold",
            isBetter ? "text-gain-text" : "text-warning-text",
          )}
        >
          <Icon size={24} aria-hidden="true" className="shrink-0" />
          {isBetter ? "Oui, sur ce test" : "Non, pas sur ce test"}
        </p>
        {takeaway !== null && <p className="text-base text-text">{takeaway}</p>}
        {inactivity !== null && <p className="text-sm text-text-muted">{inactivity}</p>}
      </div>
      <dl
        aria-label="Rendement sur le test"
        className="grid grid-cols-1 divide-y divide-border rounded-field border border-border sm:grid-cols-3 sm:divide-x sm:divide-y-0"
      >
        {run.comparison.map((line, index) => (
          <div
            key={line.code}
            className={classNames(
              "flex items-baseline justify-between gap-2 px-4 py-3 sm:flex-col sm:justify-start sm:gap-1",
              index === 0 && "bg-surface-2",
            )}
          >
            <dt className="text-sm text-text-muted">{comparisonLabel(line)}</dt>
            <dd className="font-numeric text-xl text-text">{formatPercent(line.totalReturn)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
