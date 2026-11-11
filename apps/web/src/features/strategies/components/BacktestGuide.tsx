import { useState } from "react";

import { isGlossaryCode } from "@/shared/lib/glossary";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";
import { StepChain } from "@/shared/ui/StepChain";
import { TermLabel } from "@/shared/ui/TermLabel";

import { useBacktestGuide } from "../hooks/useBacktestGuide";

/**
 * « Comment ce résultat est obtenu » (EXT-77) : l'outil de chaque étape en un schéma, puis chaque
 * mesure, son calcul et ce qu'elle dit, en une ligne. Lu dans market-engine à la première ouverture.
 */
export function BacktestGuide() {
  const [isOpened, setIsOpened] = useState(false);
  const { guide, isLoading, problem, retry } = useBacktestGuide({ isEnabled: isOpened });
  return (
    <details
      className="rounded-card surface-glass border p-4"
      onToggle={(event) => {
        if (event.currentTarget.open) setIsOpened(true);
      }}
    >
      <summary className="cursor-pointer font-medium text-text">
        Comment ce résultat est obtenu
      </summary>
      <div className="mt-4 flex flex-col gap-5">
        {isLoading && <Skeleton className="h-48 w-full" />}
        {problem !== null && (
          <ErrorState
            message={problem.detail}
            correlationId={problem.correlationId}
            onRetry={retry}
          />
        )}
        {guide !== null && (
          <>
            <StepChain
              label="Le calcul d'un backtest, étape par étape"
              steps={guide.steps.map((step) => ({
                title: step.title,
                text: `${step.tool}. ${step.text}`,
              }))}
            />
            <section aria-labelledby="backtest-guide-metrics" className="flex flex-col gap-2">
              <h3 id="backtest-guide-metrics" className="font-medium text-text">
                Chaque mesure, son calcul et ce qu'elle dit
              </h3>
              <div
                aria-hidden="true"
                className="hidden border-b border-border pb-2 text-sm text-text-muted lg:grid lg:grid-cols-[11rem_1fr_1fr_9rem] lg:gap-4"
              >
                <span>Mesure</span>
                <span>Comment on l'obtient</span>
                <span>Ce qu'elle dit</span>
                <span>Fiche</span>
              </div>
              <ul className="flex flex-col">
                {guide.metrics.map((metric) => (
                  <li
                    key={metric.code}
                    aria-label={metric.label}
                    className="grid gap-1 border-b border-border py-3 text-sm last:border-0 lg:grid-cols-[11rem_1fr_1fr_9rem] lg:gap-4"
                  >
                    <span className="font-medium text-text">
                      {isGlossaryCode(metric.glossaryCode) ? (
                        <TermLabel label={metric.label} code={metric.glossaryCode} />
                      ) : (
                        metric.label
                      )}
                    </span>
                    <span className="text-text">
                      <span className="sr-only">Comment on l'obtient : </span>
                      {metric.how}
                    </span>
                    <span className="text-text-muted">
                      <span className="sr-only">Ce qu'elle dit : </span>
                      {metric.meaning}
                    </span>
                    <span className="font-numeric text-xs text-text-muted">
                      <span className="sr-only">Fiche : </span>
                      {metric.formula}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          </>
        )}
      </div>
    </details>
  );
}
