import { formatRate } from "@/shared/i18n/format";
import type { AllocationResponse, ProposalResponse } from "@/shared/lib/api/generated/ai-service";
import { ExplainCard } from "@/shared/ui/ExplainCard";

const VOLATILITY_DIGITS = 1;

function formatVolatility(value: number): string {
  return formatRate(value, VOLATILITY_DIGITS);
}

/**
 * Pourquoi le risque change (XAI-INT-03, F-AI-20) : ce que chaque ligne ajoute ou retire à la
 * volatilité. La vue générale montre où se trouve le risque une fois la proposition appliquée.
 */
export function RiskChangeExplanation({
  current,
  proposal,
}: {
  current: AllocationResponse;
  proposal: ProposalResponse;
}) {
  const { riskChange, lines } = proposal;
  const lineOf = (symbol: string) => lines.find((line) => line.symbol === symbol);
  return (
    <ExplainCard
      title="Pourquoi le risque change ?"
      sentence={riskChange.sentence}
      method={riskChange.method}
      outputLabel="Volatilité annuelle"
      outputGlossaryCode="volatility"
      baseValue={current.volatility}
      output={proposal.allocation.volatility}
      formatOutput={formatVolatility}
      localLabel="Ce changement"
      barTone="neutral"
      rowHeading="Ligne"
      valueHeading="Part du capital"
      contributions={riskChange.lines.map((line) => {
        const proposed = lineOf(line.symbol);
        return {
          key: line.symbol,
          label: line.symbol,
          valueText:
            proposed === undefined
              ? ""
              : `${formatRate(proposed.currentWeight, 1)} puis ${formatRate(proposed.targetWeight, 1)}`,
          contribution: line.contribution,
        };
      })}
      globalImportance={lines.map((line) => ({
        key: line.symbol,
        label: line.symbol,
        importance: line.targetRiskShare,
      }))}
    />
  );
}
