import { formatNumber, formatRate } from "@/shared/i18n/format";
import type { ModelRiskResponse } from "@/shared/lib/api/generated/core-api";

const EMPTY = "—";

function rate(value: number | null): string {
  return value === null ? EMPTY : formatRate(value, 1);
}

/**
 * Le résumé du risque d'un modèle (EXT-235), en mots simples (EXT-250) : ce que dit chaque chiffre,
 * puis son nom de métier en petit. Les mesures sont celles de la comparaison, rien de plus. Une
 * mesure absente s'écrit « — », jamais 0.
 */
export function ModelRiskPills({ risk }: { risk: ModelRiskResponse }) {
  const lines = [
    {
      meaning: "Perte dépassée un jour sur vingt",
      term: "VaR 95 % à 1 jour",
      value: rate(risk.historicalVarRatio),
    },
    { meaning: "Pire chute passée", term: "Perte maximale", value: rate(risk.maxDrawdown) },
    {
      meaning: "Ampleur des variations",
      term: "Volatilité annuelle",
      value: rate(risk.annualizedVolatility),
    },
    {
      meaning: "Aussi varié que des lignes égales",
      term: "Lignes effectives",
      value: risk.effectivePositions === null ? EMPTY : formatNumber(risk.effectivePositions, 1),
    },
    {
      meaning: "Risque réduit au-dessus de 1",
      term: "Ratio de diversification",
      value:
        risk.diversificationRatio === null ? EMPTY : formatNumber(risk.diversificationRatio, 2),
    },
  ];
  return (
    <dl aria-label="Résumé du risque" className="flex flex-col divide-y divide-border">
      {lines.map((line) => (
        <div key={line.term} className="flex items-center justify-between gap-4 py-2.5">
          <dt className="flex min-w-0 flex-col">
            <span className="text-sm text-text">{line.meaning}</span>
            <span className="text-xs text-text-muted">{line.term}</span>
          </dt>
          <dd className="font-numeric text-lg text-text">{line.value}</dd>
        </div>
      ))}
    </dl>
  );
}
