import type { TrendModelResponse } from "@/shared/lib/api/generated/ai-service";
import { formatNumber, formatRate } from "@/shared/i18n/format";
import { TermLabel } from "@/shared/ui/TermLabel";

import { sentimentComparisonText } from "../utils/prediction-text";
import { ModelName } from "./ModelName";

/** Ce que dit chaque ligne face à la référence naïve : le texte, jamais la seule couleur. */
function comparisonText(isBaseline: boolean, beatsBaseline: boolean): string {
  if (isBaseline) {
    return "Référence";
  }
  return beatsBaseline ? "Fait mieux" : "Ne fait pas mieux";
}

/**
 * Comparaison des modèles d'une version (IA-PRD-01, CLAUDE.md §10 « référence d'abord ») : mesures
 * hors échantillon de la validation walk-forward, la référence naïve comprise. Le modèle retenu
 * est marqué ; un modèle qui ne bat pas la référence est montré comme tel.
 */
export function ModelComparisonTable({ model }: { model: TrendModelResponse }) {
  const sentimentText = sentimentComparisonText(model);
  return (
    <div className="flex flex-col gap-3">
      <div className="relative overflow-x-auto">
        <table className="w-full min-w-[36rem] text-sm">
          <caption className="sr-only">
            Mesures hors échantillon des modèles comparés pour {model.symbol}, version{" "}
            {model.version}
          </caption>
          <thead>
            <tr className="border-b border-border text-left text-text-muted">
              <th scope="col" className="py-2 font-medium">
                Modèle
              </th>
              <th scope="col" className="py-2 pl-4 text-right font-medium">
                <TermLabel label="Erreur moyenne" code="mean-absolute-error" />
              </th>
              <th scope="col" className="py-2 pl-4 text-right font-medium">
                <TermLabel label="Bonne direction" code="direction-accuracy" />
              </th>
              <th scope="col" className="py-2 pl-4 text-right font-medium">
                <TermLabel label="Couverture" code="interval-coverage" />
              </th>
              <th scope="col" className="py-2 pl-4 text-right font-medium">
                <TermLabel
                  label="Prédictions"
                  code="walk-forward"
                  context="Ici : le nombre de séances de test sur lesquelles le modèle a prédit, sans les avoir vues."
                />
              </th>
              <th scope="col" className="py-2 pl-4 text-right font-medium">
                <TermLabel label="Face à la référence" code="naive-baseline" />
              </th>
            </tr>
          </thead>
          <tbody>
            {model.scores.map((scores) => {
              const isChosen = scores.algorithm === model.chosenAlgorithm;
              return (
                <tr key={scores.algorithm} className="border-b border-border last:border-0">
                  <th scope="row" className="py-2 text-left font-normal text-text">
                    <ModelName algorithm={scores.algorithm} label={scores.label} />
                    {isChosen && (
                      <span className="ml-2 rounded-field border border-accent px-2 py-0.5 text-xs font-medium text-accent-text">
                        Retenu
                      </span>
                    )}
                  </th>
                  <td className="py-2 text-right font-numeric">
                    {formatRate(scores.meanAbsoluteError, 2)}
                  </td>
                  <td className="py-2 text-right font-numeric">
                    {formatRate(scores.directionAccuracy, 1)}
                  </td>
                  <td className="py-2 text-right font-numeric">
                    {formatRate(scores.intervalCoverage, 1)}
                  </td>
                  <td className="py-2 text-right font-numeric">
                    {formatNumber(scores.predictions, 0)}
                  </td>
                  <td
                    className={
                      scores.isBaseline
                        ? "py-2 text-right text-text-muted"
                        : scores.beatsBaseline
                          ? "py-2 text-right text-gain-text"
                          : "py-2 text-right text-loss-text"
                    }
                  >
                    {comparisonText(scores.isBaseline, scores.beatsBaseline)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {sentimentText !== null && <p className="text-sm text-text-muted">{sentimentText}</p>}
    </div>
  );
}
