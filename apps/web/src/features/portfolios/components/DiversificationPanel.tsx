import { CircleCheck, CircleGauge, TriangleAlert } from "lucide-react";

import { formatNumber, formatRate } from "@/shared/i18n/format";
import type { PortfolioRiskResponse } from "@/shared/lib/api/generated/core-api";
import { classNames } from "@/shared/lib/class-names";
import { Notice } from "@/shared/ui/Notice";
import { TermLabel } from "@/shared/ui/TermLabel";

type Level = NonNullable<PortfolioRiskResponse["diversificationLevel"]>;

/** Mot, icône et couleur de chaque niveau : la couleur n'est jamais le seul signal (NFR-02). */
const LEVELS: Record<
  Level,
  { label: string; text: string; bar: string; Icon: typeof CircleCheck }
> = {
  LOW: {
    label: "Diversification faible",
    text: "text-warning-text",
    bar: "bg-warning",
    Icon: TriangleAlert,
  },
  MEDIUM: {
    label: "Diversification moyenne",
    text: "text-info-text",
    bar: "bg-info",
    Icon: CircleGauge,
  },
  HIGH: {
    label: "Bonne diversification",
    text: "text-gain-text",
    bar: "bg-gain",
    Icon: CircleCheck,
  },
};

function points(value: number | null, of: number): string {
  return `${formatNumber(value ?? 0, 1)} sur ${String(of)}`;
}

/**
 * Score de diversification (RSK-03, F-RSK-12) : la note, ses trois parts, et les alertes et
 * suggestions écrites par le serveur.
 */
export function DiversificationPanel({ risk }: { risk: PortfolioRiskResponse }) {
  if (risk.diversificationScore === null || risk.diversificationLevel === null) {
    return null;
  }
  const { label, text, bar, Icon } = LEVELS[risk.diversificationLevel];
  const isLow = risk.diversificationLevel === "LOW";
  // Diversification faible : le serveur met l'alerte en premier, puis les suggestions
  const alert = isLow ? risk.diversificationAdvice[0] : undefined;
  const suggestions = isLow ? risk.diversificationAdvice.slice(1) : risk.diversificationAdvice;
  return (
    <section aria-label="Score de diversification" className="flex flex-col gap-3">
      <h3 className="text-base">
        <TermLabel label="Score de diversification" code="diversification-score" />
      </h3>
      <p className={classNames("flex items-center gap-2 font-semibold", text)}>
        <Icon size={18} aria-hidden="true" />
        {label} · {String(risk.diversificationScore)} sur 100
      </p>
      <div className="h-2 w-full overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
        <div
          className={classNames("h-full rounded-full", bar)}
          style={{ width: `${String(Math.max(risk.diversificationScore, 2))}%` }}
        />
      </div>
      <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
        <div>
          <dt className="text-text-muted">Positions</dt>
          <dd className="font-numeric">
            {points(risk.diversificationPositionsPoints, 50)}
            {risk.exposure.effectivePositions !== null &&
              ` · ≈ ${formatNumber(risk.exposure.effectivePositions, 1)} de même taille`}
          </dd>
        </div>
        <div>
          <dt className="text-text-muted">Classes d'actifs</dt>
          <dd className="font-numeric">
            {points(risk.diversificationClassesPoints, 25)} ·{" "}
            {String(risk.diversificationAssetClasses ?? 0)} sur 4
          </dd>
        </div>
        <div>
          <dt className="text-text-muted">
            <TermLabel label="Corrélations" code="correlation" />
          </dt>
          <dd className="font-numeric">
            {points(risk.diversificationCorrelationPoints, 25)} ·{" "}
            {risk.diversificationAverageCorrelation === null
              ? "inconnues"
              : `moyenne ${formatNumber(risk.diversificationAverageCorrelation, 2)}`}
          </dd>
        </div>
      </dl>
      {alert !== undefined && (
        <Notice tone="warning" title="Alerte : diversification faible">
          <p>{alert}</p>
        </Notice>
      )}
      {suggestions.length > 0 && (
        <ul
          aria-label="Suggestions de diversification"
          className="flex list-disc flex-col gap-1 pl-5 text-sm"
        >
          {suggestions.map((suggestion) => (
            <li key={suggestion}>{suggestion}</li>
          ))}
        </ul>
      )}
      {risk.largestPositionSymbol !== null && risk.largestPositionShare !== null && (
        <p className="text-xs text-text-muted">
          Position la plus lourde : {risk.largestPositionSymbol},{" "}
          {formatRate(risk.largestPositionShare, 1)} de la valeur investie.
        </p>
      )}
    </section>
  );
}
