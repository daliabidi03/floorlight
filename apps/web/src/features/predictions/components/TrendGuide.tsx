import { StepChain } from "@/shared/ui/StepChain";

import { GuideDetails } from "./GuideDetails";
import { ModelGuideList } from "./ModelGuideList";

/** « Comment cette IA prévoit » (EXT-73) : quelle IA, le calcul en quatre étapes, les cinq modèles. */
export function TrendGuide() {
  return (
    <GuideDetails summary="Comment cette IA prévoit">
      {(guide) => (
        <>
          <dl className="grid gap-4 md:grid-cols-2">
            {guide.questions.map((item) => (
              <div key={item.question} className="flex flex-col gap-1">
                <dt className="font-medium text-text">{item.question}</dt>
                <dd className="text-sm text-text-muted">{item.answer}</dd>
              </div>
            ))}
          </dl>
          <section aria-labelledby="trend-guide-chain" className="flex flex-col gap-3">
            <h3 id="trend-guide-chain" className="font-medium text-text">
              Le calcul, étape par étape
            </h3>
            <StepChain
              steps={guide.trendSteps}
              label="Le calcul d'une prévision, étape par étape"
            />
          </section>
          <section aria-labelledby="trend-guide-models" className="flex flex-col gap-3">
            <h3 id="trend-guide-models" className="font-medium text-text">
              Les {guide.models.length} modèles
            </h3>
            <ModelGuideList models={guide.models} />
          </section>
        </>
      )}
    </GuideDetails>
  );
}
