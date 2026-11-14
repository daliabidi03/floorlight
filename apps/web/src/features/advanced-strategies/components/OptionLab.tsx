import { useState } from "react";

import { Card } from "@/shared/ui/Card";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Notice } from "@/shared/ui/Notice";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useOptionEvaluation } from "../hooks/useOptionEvaluation";
import { useOptionStrategies } from "../hooks/useOptionStrategies";
import { DEFAULT_SETTINGS, toOptionRequest } from "../utils/option-settings";
import { OptionInputsCard } from "./OptionInputsCard";
import { OptionLegsCard } from "./OptionLegsCard";
import { OptionPayoffCard } from "./OptionPayoffCard";
import { OptionSettingsForm } from "./OptionSettingsForm";
import { OptionSummary } from "./OptionSummary";

/**
 * Laboratoire des options (FOR-04) : une stratégie réglée à gauche, son prix de Black-Scholes,
 * son diagramme de gain et de perte et ses sensibilités dessous, recalculés par le moteur de
 * marché à chaque réglage, avec le cours, la volatilité et le taux du moment.
 */
export function OptionLab() {
  const strategies = useOptionStrategies();
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const evaluation = useOptionEvaluation(toOptionRequest(settings));
  const result = evaluation.result;
  // Le formulaire et la place du résultat arrivent ensemble, avec la liste des stratégies : le
  // formulaire ne grandit plus en poussant le résultat vers le bas (analyse du 14/11/2026). Le
  // résultat n'est pas attendu : un recalcul ne doit jamais retirer le formulaire en pleine saisie.
  if (strategies.strategies === null && strategies.error === null) {
    return <Skeleton className="h-[48rem] w-full" />;
  }
  return (
    <div className="flex flex-col gap-6">
      <Card title="Stratégie à étudier" headingLevel={2}>
        {strategies.strategies !== null ? (
          <OptionSettingsForm
            settings={settings}
            strategies={strategies.strategies}
            market={
              result === null
                ? null
                : {
                    historicalVolatility: result.volatility.historical,
                    publishedRate: result.rate.published,
                  }
            }
            onChange={setSettings}
          />
        ) : (
          <ErrorState
            message="Les stratégies d'options sont indisponibles pour le moment."
            onRetry={strategies.retry}
          />
        )}
      </Card>
      {/* Le résultat précédent reste lisible pendant le calcul suivant : aucune atténuation, qui ferait
          tomber le contraste du texte (WCAG 1.4.3) ; une mention dit que le calcul est en cours */}
      <p role="status" className="min-h-5 text-sm text-text-muted">
        {evaluation.isEvaluating ? "Calcul en cours…" : ""}
      </p>
      {evaluation.problem !== null ? (
        <Notice tone="warning" title="Calcul impossible avec ces réglages">
          {evaluation.problem}
        </Notice>
      ) : result === null ? (
        <div aria-busy="true" className="flex flex-col gap-4">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-80 w-full" />
        </div>
      ) : (
        <div className="flex flex-col gap-6" aria-busy={evaluation.isEvaluating}>
          <OptionSummary result={result} />
          <OptionPayoffCard result={result} />
          {/* Sept colonnes de chiffres : le tableau des jambes prend toute la largeur */}
          <OptionLegsCard result={result} />
          <OptionInputsCard result={result} />
        </div>
      )}
    </div>
  );
}
