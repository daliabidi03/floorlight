import { formatFeatureValue } from "@/features/predictions/utils/prediction-text";
import { formatDate, formatRate } from "@/shared/i18n/format";
import type { AgentRunResponse, DecisionResponse } from "@/shared/lib/api/generated/ai-service";
import { ExplainCard } from "@/shared/ui/ExplainCard";

const CONFIDENCE_DIGITS = 1;

function formatConfidence(value: number): string {
  return formatRate(value, CONFIDENCE_DIGITS);
}

/**
 * Pourquoi une décision (IA-AGT-04, XAI-INT) : SHAP sur la confiance dans l'action retenue, LIME
 * en contrôle, et la bascule vers le poids moyen de chaque variable sur toute l'année.
 */
export function DecisionExplanation({
  run,
  decision,
}: {
  run: AgentRunResponse;
  decision: DecisionResponse;
}) {
  const { baseConfidence } = decision;
  if (baseConfidence === null || baseConfidence === undefined) {
    return <p className="text-sm text-text-muted">{run.explanationMethod}</p>;
  }
  return (
    <ExplainCard
      title={`Pourquoi « ${decision.actionLabel} » le ${formatDate(decision.day)} ?`}
      sentence={decision.why}
      method={run.explanationMethod ?? ""}
      outputLabel="Confiance de l'agent"
      outputGlossaryCode="agent-confidence"
      baseValue={baseConfidence}
      output={decision.confidence}
      formatOutput={formatConfidence}
      localLabel="Cette décision"
      barTone="neutral"
      contributions={decision.reasons.map((reason) => ({
        key: reason.feature,
        label: reason.label,
        valueText: formatFeatureValue(reason.value, reason.unit),
        contribution: reason.effect,
      }))}
      globalImportance={run.importance.map((line) => ({
        key: line.feature,
        label: line.label,
        importance: line.effect,
      }))}
      checkWeights={(decision.limeWeights ?? []).map((line) => ({
        key: line.feature,
        label: line.label,
        weight: line.effect,
      }))}
    />
  );
}
