import type { TargetComparisonResponse } from "@/shared/lib/api/generated/risk-lab";

const REFERENCE = "NAIVE";

/** « À retenir » d'une cible : le meilleur modèle bat-il la référence pendant la crise ? */
export function comparisonSentence(target: TargetComparisonResponse): string {
  const best = target.scores[0];
  if (best === undefined) {
    return "";
  }
  if (!target.beatsReference || best.family === REFERENCE) {
    return "Aucun modèle ne bat la référence : appris sans avoir vu de crise, aucun ne l'a prévue.";
  }
  return `Meilleur modèle : ${best.label.toLocaleLowerCase("fr-FR")}, et il bat la référence.`;
}
