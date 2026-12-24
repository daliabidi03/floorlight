import { formatPercent, formatRate } from "@/shared/i18n/format";
import type { AgentRunResponse } from "@/shared/lib/api/generated/ai-service";
import { Card } from "@/shared/ui/Card";
import { DivergingBars } from "@/shared/ui/charts/DivergingBars";

import { comparisonLabel } from "../utils/agent-text";

/**
 * Le suivi de l'entraînement ouvert (EXT-233, colonne de droite) : deux petits graphiques tirés de
 * la comparaison que l'ai-service calcule, le rendement et la baisse maximale de l'agent et de ses
 * deux références, sur la même période de test. Les courbes d'apprentissage (récompense, perte) ne
 * sont pas renvoyées par l'API : elles ne sont pas dessinées (ADR-103).
 */
export function AgentScoreboard({
  run,
  isEmbedded = false,
}: {
  run: AgentRunResponse;
  /** Dans le panneau de la performance comparée (EXT-236-R2) : les deux graphiques sans carte. */
  isEmbedded?: boolean;
}) {
  // Une seule échelle pour le rendement et la baisse : un point de baisse a la même longueur qu'un
  // point de gain (critique du 24/11/2026 : deux échelles faisaient paraître 9,4 % plus grand que 38,3 %)
  const scaleMaximum = Math.max(
    0,
    ...run.comparison.flatMap((line) => [Math.abs(line.totalReturn), line.maxDrawdown]),
  );
  const content = (
    // L'une sous l'autre, sur toute la largeur : côte à côte, les libellés passaient sur trois lignes
    <div className="grid grid-cols-1 gap-5">
      <section aria-labelledby="agent-rendements" className="flex flex-col gap-2">
        <h3 id="agent-rendements" className="text-sm font-medium text-text">
          Rendement sur le test
        </h3>
        <DivergingBars
          label="Rendement de l'agent et de ses références"
          tone="gainLoss"
          scaleMaximum={scaleMaximum}
          bars={run.comparison.map((line) => ({
            key: line.code,
            label: comparisonLabel(line),
            value: line.totalReturn,
            valueText: formatPercent(line.totalReturn),
          }))}
        />
      </section>
      <section aria-labelledby="agent-baisses" className="flex flex-col gap-2">
        <h3 id="agent-baisses" className="text-sm font-medium text-text">
          Baisse maximale
        </h3>
        {/* La même grille que le rendement : une baisse se lit du côté des pertes */}
        <DivergingBars
          label="Baisse maximale de l'agent et de ses références"
          tone="gainLoss"
          scaleMaximum={scaleMaximum}
          bars={run.comparison.map((line) => ({
            key: line.code,
            label: comparisonLabel(line),
            value: -line.maxDrawdown,
            valueText: formatRate(line.maxDrawdown, 1),
          }))}
        />
      </section>
    </div>
  );
  if (isEmbedded) {
    return content;
  }
  return (
    <Card isPanel title="Face à ses références" headingLevel={2}>
      {content}
    </Card>
  );
}
