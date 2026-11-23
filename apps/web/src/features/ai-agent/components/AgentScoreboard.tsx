import { formatPercent, formatRate } from "@/shared/i18n/format";
import type { AgentRunResponse } from "@/shared/lib/api/generated/ai-service";
import { Card } from "@/shared/ui/Card";
import { DivergingBars } from "@/shared/ui/charts/DivergingBars";
import { HorizontalBars } from "@/shared/ui/charts/HorizontalBars";

/**
 * Le suivi de l'entraînement ouvert (EXT-233, colonne de droite) : deux petits graphiques tirés de
 * la comparaison que l'ai-service calcule, le rendement et la baisse maximale de l'agent et de ses
 * deux références, sur la même période de test. Les courbes d'apprentissage (récompense, perte) ne
 * sont pas renvoyées par l'API : elles ne sont pas dessinées (ADR-103).
 */
export function AgentScoreboard({ run }: { run: AgentRunResponse }) {
  return (
    <Card isPanel title="Face à ses références" headingLevel={2}>
      <div className="flex flex-col gap-5">
        <section aria-labelledby="agent-rendements" className="flex flex-col gap-2">
          <h3 id="agent-rendements" className="text-sm font-medium text-text">
            Rendement sur le test
          </h3>
          <DivergingBars
            label="Rendement de l'agent et de ses références"
            tone="gainLoss"
            bars={run.comparison.map((line) => ({
              key: line.code,
              label: line.label,
              value: line.totalReturn,
              valueText: formatPercent(line.totalReturn),
            }))}
          />
        </section>
        <section aria-labelledby="agent-baisses" className="flex flex-col gap-2">
          <h3 id="agent-baisses" className="text-sm font-medium text-text">
            Baisse maximale
          </h3>
          <HorizontalBars
            label="Baisse maximale de l'agent et de ses références"
            bars={run.comparison.map((line) => ({
              key: line.code,
              label: line.label,
              value: line.maxDrawdown,
              valueText: formatRate(line.maxDrawdown, 1),
            }))}
          />
        </section>
      </div>
    </Card>
  );
}
