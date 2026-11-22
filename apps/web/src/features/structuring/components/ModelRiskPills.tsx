import { formatNumber, formatRate } from "@/shared/i18n/format";
import type { ModelRiskResponse } from "@/shared/lib/api/generated/core-api";

const EMPTY = "—";

function rate(value: number | null): string {
  return value === null ? EMPTY : formatRate(value, 1);
}

/**
 * Le résumé du risque d'un modèle en pastilles (EXT-235) : les mesures que market-engine calcule
 * déjà pour la comparaison, rien de plus. Une mesure absente s'écrit « — », jamais 0.
 */
export function ModelRiskPills({ risk }: { risk: ModelRiskResponse }) {
  const pills = [
    { label: "Volatilité annuelle", value: rate(risk.annualizedVolatility) },
    { label: "VaR 95 % à 1 jour", value: rate(risk.historicalVarRatio) },
    { label: "Perte maximale", value: rate(risk.maxDrawdown) },
    {
      label: "Lignes effectives",
      value: risk.effectivePositions === null ? EMPTY : formatNumber(risk.effectivePositions, 1),
    },
    {
      label: "Ratio de diversification",
      value:
        risk.diversificationRatio === null ? EMPTY : formatNumber(risk.diversificationRatio, 2),
    },
  ];
  return (
    <dl aria-label="Résumé du risque" className="flex flex-wrap gap-2">
      {pills.map((pill) => (
        <div
          key={pill.label}
          className="flex items-baseline gap-2 rounded-full border border-border px-3 py-1 text-xs"
        >
          <dt className="text-text-muted">{pill.label}</dt>
          <dd className="font-numeric text-text">{pill.value}</dd>
        </div>
      ))}
    </dl>
  );
}
