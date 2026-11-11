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
            <div className="relative overflow-x-auto">
              <table className="w-full min-w-[40rem] text-sm">
                <caption className="sr-only">Chaque mesure, son calcul et ce qu'elle dit</caption>
                <thead>
                  <tr className="border-b border-border text-left text-text-muted">
                    <th scope="col" className="py-2 font-medium">
                      Mesure
                    </th>
                    <th scope="col" className="py-2 pl-4 font-medium">
                      Comment on l'obtient
                    </th>
                    <th scope="col" className="py-2 pl-4 font-medium">
                      Ce qu'elle dit
                    </th>
                    <th scope="col" className="py-2 pl-4 font-medium">
                      Fiche
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {guide.metrics.map((metric) => (
                    <tr
                      key={metric.code}
                      className="border-b border-border align-top last:border-0"
                    >
                      <th scope="row" className="py-2 text-left font-medium text-text">
                        {isGlossaryCode(metric.glossaryCode) ? (
                          <TermLabel label={metric.label} code={metric.glossaryCode} />
                        ) : (
                          metric.label
                        )}
                      </th>
                      <td className="py-2 pl-4 text-text">{metric.how}</td>
                      <td className="py-2 pl-4 text-text-muted">{metric.meaning}</td>
                      <td className="py-2 pl-4 font-numeric text-xs text-text-muted">
                        {metric.formula}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </details>
  );
}
