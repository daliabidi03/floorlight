import type { ModelPortfolioResponse } from "@/shared/lib/api/generated/core-api";

import { ModelRiskRow } from "./ModelRiskRow";

const HEADERS = [
  "Volatilité annuelle",
  "VaR 95 % à 1 jour",
  "Perte maximale",
  "Lignes effectives",
  "Ratio de diversification",
];

/** Les modèles côte à côte : le risque et la diversification de chacun, mêmes mesures (EXT-145). */
export function ModelComparison({
  models,
  chosenId,
  onChoose,
}: {
  models: ModelPortfolioResponse[];
  chosenId: string | null;
  onChoose: (modelId: string) => void;
}) {
  return (
    <div
      className="relative overflow-x-auto"
      tabIndex={0}
      role="region"
      aria-label="Comparaison des modèles"
    >
      <table className="w-full min-w-[46rem] text-sm">
        <caption className="sr-only">
          Risque et diversification de chaque portefeuille modèle, mesurés sur un nominal de 100 000
        </caption>
        <thead>
          <tr className="text-left text-xs text-text-muted">
            <th scope="col" className="py-2 font-normal">
              Modèle
            </th>
            {HEADERS.map((header) => (
              <th key={header} scope="col" className="py-2 pr-4 text-right font-normal">
                {header}
              </th>
            ))}
            <th scope="col" className="py-2 font-normal">
              <span className="sr-only">Données</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {models.map((model) => (
            <ModelRiskRow
              key={model.id}
              model={model}
              isChosen={model.id === chosenId}
              onChoose={() => {
                onChoose(model.id);
              }}
            />
          ))}
        </tbody>
      </table>
      <p className="pt-2 text-xs text-text-muted">
        VaR : la perte dépassée un jour sur vingt. Diversification au-dessus de 1 : moins de risque.
      </p>
    </div>
  );
}
