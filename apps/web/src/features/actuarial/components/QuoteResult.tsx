import { formatDateTime, formatRate } from "@/shared/i18n/format";
import type { QuoteResponse } from "@/shared/lib/api/generated/risk-lab";
import { Card } from "@/shared/ui/Card";
import { DataBadge } from "@/shared/ui/DataBadge";
import { ExplainCard } from "@/shared/ui/ExplainCard";

import { moneyOf } from "../utils/product-text";

const RATE_DIGITS = 1;

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-sm text-text-muted">{label}</dt>
      <dd className="font-numeric text-text">{value}</dd>
    </div>
  );
}

/** La prime d'un contrat : du coût attendu au prix, avec l'incertitude et le pourquoi (ACT-01). */
export function QuoteResult({ quote }: { quote: QuoteResponse }) {
  const { explanation, currency } = quote;
  const loading = `${formatRate(quote.expenseLoading, RATE_DIGITS)} et ${formatRate(quote.profitLoading, RATE_DIGITS)}`;
  return (
    <div className="flex flex-col gap-6">
      <Card
        title={`Prime commerciale : ${moneyOf(quote.commercialPremium, currency)} par an`}
        description={`De ${moneyOf(quote.lowPremium, currency)} à ${moneyOf(quote.highPremium, currency)} selon l'incertitude du modèle.`}
        actions={<DataBadge kind="computed" />}
      >
        <div className="flex flex-col gap-3">
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 md:grid-cols-3 xl:grid-cols-5">
            {quote.frequency !== null && (
              <Fact label="Fréquence annuelle" value={formatRate(quote.frequency, RATE_DIGITS)} />
            )}
            {quote.meanCost !== null && (
              <Fact label="Coût moyen" value={moneyOf(quote.meanCost, currency)} />
            )}
            <Fact label="Part couverte" value={formatRate(quote.coverageShare, RATE_DIGITS)} />
            <Fact label="Prime pure" value={moneyOf(quote.purePremium, currency)} />
            <Fact label="Frais et bénéfice" value={loading} />
          </dl>
          <p className="text-sm text-text-muted">
            {quote.modelName}, entraîné le {formatDateTime(quote.modelCreatedAt)}
          </p>
          <p role="note" className="text-sm text-text-muted">
            {quote.disclaimer}
          </p>
        </div>
      </Card>
      <ExplainCard
        title="Pourquoi cette prime ?"
        sentence={explanation.sentence}
        method={explanation.method}
        outputLabel="Prime pure du modèle, avant franchise et plafond"
        outputGlossaryCode="pure-premium"
        baseValue={explanation.baseValue}
        output={explanation.output}
        formatOutput={(value) => moneyOf(value, currency)}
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
      />
    </div>
  );
}
