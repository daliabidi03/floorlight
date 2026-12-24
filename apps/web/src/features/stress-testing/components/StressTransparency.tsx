import type { StressGuideResponse } from "@/shared/lib/api/generated/risk-lab";
import { Card } from "@/shared/ui/Card";
import { FoldedPanel } from "@/shared/ui/FoldedPanel";

import { GuidedPath } from "./GuidedPath";
import { GuideSources } from "./guide/GuideSources";

/**
 * Tout dire, sur la page même (EXT-137) : le parcours guidé, puis trois volets repliés : d'où
 * viennent les données, comment on arrive au résultat, pourquoi ces banques, seuils et chocs.
 * Écrit une fois dans le risk-lab : l'onglet « Comprendre » et le rapport PDF disent la même chose.
 */
export function StressTransparency({ guide }: { guide: StressGuideResponse }) {
  return (
    <Card title="Comprendre le calcul" headingLevel={2}>
      <div className="flex flex-col gap-4">
        <GuidedPath
          steps={guide.calculation}
          exampleBank={guide.exampleBank}
          exampleScenario={guide.exampleScenario}
        />
        <FoldedPanel title="D'où viennent les données">
          <GuideSources sources={guide.sources} />
        </FoldedPanel>
        <FoldedPanel title="Comment on arrive au résultat">
          <ol className="flex flex-col gap-3">
            {guide.calculation.map((step) => (
              <li key={step.title} className="flex flex-col gap-1 border-t border-border pt-3">
                <p className="font-medium text-text">{step.title}</p>
                <p className="font-numeric text-sm text-text">{step.formula}</p>
                <p className="text-sm text-text-muted">{step.example}</p>
              </li>
            ))}
          </ol>
        </FoldedPanel>
        <FoldedPanel title="Pourquoi ces banques, ces seuils, ces chocs">
          <dl className="flex flex-col gap-3">
            {guide.why.map((answer) => (
              <div
                key={answer.question}
                className="flex flex-col gap-1 border-t border-border pt-3"
              >
                <dt className="font-medium text-text">{answer.question}</dt>
                <dd className="text-sm text-text-muted">{answer.answer}</dd>
                <dd className="text-xs text-text-muted">Sources : {answer.sources.join(" ; ")}</dd>
              </div>
            ))}
          </dl>
        </FoldedPanel>
      </div>
    </Card>
  );
}
