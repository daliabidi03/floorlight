import { CircleCheck, CircleMinus } from "lucide-react";

import { baselineLines } from "@/features/predictions/utils/asset-score-text";
import type { AssetScoreMeasuresResponse } from "@/shared/lib/api/generated/ai-service";

/**
 * Une version face à ses références (EXT-115), en deux lignes courtes : le modèle de risque, puis
 * celui du rendement, chacun avec son erreur hors échantillon et celle de sa référence. Le verdict
 * est dit par l'icône et son texte, jamais par la couleur seule.
 */
export function BaselineVerdict({ scores }: { scores: AssetScoreMeasuresResponse }) {
  return (
    <ul className="flex flex-col gap-1">
      {baselineLines(scores).map((line) => (
        <li key={line.label} className="flex items-start gap-2 text-left">
          {line.beats ? (
            <CircleCheck
              size={16}
              aria-label="meilleur que sa référence"
              className="mt-0.5 shrink-0 text-gain-text"
            />
          ) : (
            <CircleMinus
              size={16}
              aria-label="pas meilleur que sa référence"
              className="mt-0.5 shrink-0 text-text-muted"
            />
          )}
          <span className="text-text-muted">
            <span className="text-text">{line.label}</span>{" "}
            <span className="font-numeric">{line.error}</span> d'erreur, contre{" "}
            <span className="font-numeric">{line.baseline}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
