import { formatDateTime, formatPoints, formatRate } from "@/shared/i18n/format";
import type { ClaimProbabilityResponse } from "@/shared/lib/api/generated/risk-lab";
import { Card } from "@/shared/ui/Card";
import { DataBadge } from "@/shared/ui/DataBadge";
import { ExplainCard } from "@/shared/ui/ExplainCard";

const RATE_DIGITS = 1;

/** La probabilité d'un sinistre pour un contrat : son intervalle, et le pourquoi (ACT-03). */
export function ClaimResult({ result }: { result: ClaimProbabilityResponse }) {
  const { explanation } = result;
  return (
    <div className="flex flex-col gap-6">
      <Card
        title={`Probabilité d'au moins un sinistre en un an : ${formatRate(result.probability, RATE_DIGITS)}`}
        description={`De ${formatRate(result.low, RATE_DIGITS)} à ${formatRate(result.high, RATE_DIGITS)} selon l'incertitude du modèle.`}
        actions={<DataBadge kind="computed" />}
      >
        <div className="flex flex-col gap-3">
          <p className="text-sm text-text-muted">
            {result.modelName}, entraîné le {formatDateTime(result.modelCreatedAt)}
          </p>
          <p role="note" className="text-sm text-text-muted">
            {result.disclaimer}
          </p>
        </div>
      </Card>
      <ExplainCard
        title="Pourquoi cette probabilité ?"
        sentence={explanation.sentence}
        method={explanation.method}
        outputLabel="Probabilité d'au moins un sinistre en un an"
        outputGlossaryCode="claim-probability"
        baseValue={explanation.baseValue}
        output={explanation.output}
        formatOutput={(value) => formatRate(value, RATE_DIGITS)}
        contributions={explanation.contributions.map((item) => ({
          key: item.code,
          label: item.label,
          valueText: item.valueText,
          contribution: item.contribution,
        }))}
        globalImportance={explanation.importance.map((item) => ({
          key: item.code,
          label: item.label,
          importance: item.weight,
        }))}
        checkWeights={explanation.checkWeights.map((item) => ({
          key: item.code,
          label: item.label,
          weight: item.weight,
        }))}
        localLabel="Ce contrat"
        valueHeading="Valeur du contrat"
        barTone="neutral"
        formatContribution={(value) => formatPoints(value, RATE_DIGITS)}
      />
    </div>
  );
}
