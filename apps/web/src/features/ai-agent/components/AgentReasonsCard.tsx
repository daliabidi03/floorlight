import { formatRate } from "@/shared/i18n/format";
import type { AgentRunResponse } from "@/shared/lib/api/generated/ai-service";
import { Card } from "@/shared/ui/Card";
import { DataBadge } from "@/shared/ui/DataBadge";
import { HorizontalBars } from "@/shared/ui/charts/HorizontalBars";

const MAIN_REASONS = 3;

/**
 * L'explication et les sources à côté du signal (audit de design) : les trois variables qui ont le
 * plus pesé sur l'année de test, puis d'où viennent les cours. Le détail (SHAP, LIME, limites) reste
 * dans le volet du dessous.
 */
export function AgentReasonsCard({ run }: { run: AgentRunResponse }) {
  const reasons = [...run.importance]
    .sort((left, right) => right.effect - left.effect)
    .slice(0, MAIN_REASONS);
  return (
    <Card isPanel title="Ce qui a pesé" headingLevel={2}>
      <div className="flex flex-col gap-4">
        {reasons.length > 0 ? (
          <HorizontalBars
            isStacked
            label="Les trois variables qui ont le plus pesé"
            bars={reasons.map((line) => ({
              key: line.feature,
              label: line.label,
              value: line.effect,
              valueText: formatRate(line.effect, 1),
            }))}
          />
        ) : (
          <p className="text-sm text-text-muted">Aucun poids calculé pour cet entraînement.</p>
        )}
        <div className="flex flex-col gap-1.5 border-t border-border pt-3 text-xs text-text-muted">
          <p className="flex flex-wrap items-center gap-2 font-medium text-text">
            Sources <DataBadge kind={run.isSynthetic ? "synthetic" : "historical"} />
          </p>
          <ul className="flex flex-col gap-1">
            {run.sources.map((source) => (
              <li key={source.name}>
                {source.name} ({source.licence})
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Card>
  );
}
