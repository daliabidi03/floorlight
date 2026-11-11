import { formatRate } from "@/shared/i18n/format";
import type { GuideAnswerResponse, SensitivityResponse } from "@/shared/lib/api/generated/risk-lab";

import { GuideAnswers } from "./GuideAnswers";

const RATE_DIGITS = 1;

/** Un effet relatif sur les créances classées : « +7,5 % », « −0,9 % », « 0 % ». */
function effect(value: number): string {
  return `${value > 0 ? "+" : ""}${formatRate(value, RATE_DIGITS)}`;
}

/**
 * Les modèles (EXT-69) : pourquoi un modèle et pourquoi celui-là, sur quelles données, comment il
 * a été testé ; puis ce qu'il a appris, les vrais coefficients de la chaîne.
 */
export function GuideModels({
  answers,
  sensitivity,
}: {
  answers: GuideAnswerResponse[];
  sensitivity: SensitivityResponse;
}) {
  return (
    <div className="flex flex-col gap-5">
      <GuideAnswers answers={answers} />
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-card border border-border bg-surface-1 p-4">
          <dt className="text-sm text-text-muted">Par point de chômage en plus</dt>
          <dd className="font-numeric text-xl text-text">{effect(sensitivity.unemployment)}</dd>
          <dd className="text-xs text-text-muted">de créances classées, en relatif</dd>
        </div>
        <div className="rounded-card border border-border bg-surface-1 p-4">
          <dt className="text-sm text-text-muted">Par point de croissance en plus</dt>
          <dd className="font-numeric text-xl text-text">{effect(sensitivity.gdpGrowth)}</dd>
          <dd className="text-xs text-text-muted">de créances classées, en relatif</dd>
        </div>
        <div className="rounded-card border border-border bg-surface-1 p-4">
          <dt className="text-sm text-text-muted">Par point de taux en plus</dt>
          <dd className="font-numeric text-xl text-text">{effect(sensitivity.policyRate)}</dd>
          <dd className="text-xs text-text-muted">
            fixé à zéro : son signe est faux dans l'historique
          </dd>
        </div>
      </dl>
    </div>
  );
}
