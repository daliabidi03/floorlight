import { useState } from "react";

import type {
  AllocationGroupResponseDimension,
  PortfolioRiskResponse,
} from "@/shared/lib/api/generated/core-api";
import { formatNumber, formatRate } from "@/shared/i18n/format";
import { classNames } from "@/shared/lib/class-names";
import { Card } from "@/shared/ui/Card";
import { CardHint } from "@/shared/ui/CardHint";
import { ErrorState } from "@/shared/ui/ErrorState";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";
import { Skeleton } from "@/shared/ui/Skeleton";

import { usePortfolioRisk } from "../hooks/usePortfolioRisk";

const DIMENSIONS: { value: AllocationGroupResponseDimension; label: string }[] = [
  { value: "SECTOR", label: "Secteur" },
  { value: "ZONE", label: "Zone" },
  { value: "ASSET_CLASS", label: "Classe" },
  { value: "CURRENCY", label: "Devise" },
  { value: "INSTRUMENT", label: "Instrument" },
];
const CASH_KEY = "CASH";

function labelOf(dimension: AllocationGroupResponseDimension): string {
  return DIMENSIONS.find((item) => item.value === dimension)?.label ?? "";
}
const SHOWN_LINES = 8;
const RATIO_EXPLANATION =
  "Ratio de diversification : la volatilité moyenne des positions, pondérée par leur part, divisée " +
  "par celle du portefeuille. 1 : tout bouge ensemble ; au-dessus, les positions se compensent.";
const LINES_EXPLANATION =
  "Nombre effectif de lignes : 1 ÷ indice de Herfindahl. 10 positions de même taille en valent 10 ; " +
  "une position de 90 % et neuf de 1 % n'en valent qu'à peine plus d'une.";

/**
 * La diversification d'un portefeuille (EXT-143) : la répartition par secteur, zone, classe, devise
 * et instrument, calculée par market-engine ; le nombre effectif de lignes, le ratio de
 * diversification et les paires les plus corrélées. Les chiffres d'abord, l'explication derrière ⓘ.
 */
export function DiversificationCard({ portfolioId }: { portfolioId: string }) {
  const { risk, isLoading, error, retry } = usePortfolioRisk(portfolioId);
  const [dimension, setDimension] = useState<AllocationGroupResponseDimension>("SECTOR");
  return (
    <Card title="Diversification" headingLevel={2}>
      {isLoading && <Skeleton className="h-64 w-full" />}
      {error !== null && (
        <ErrorState message="La diversification n'a pas pu être calculée." onRetry={retry} />
      )}
      {risk !== null && (
        <DiversificationContent risk={risk} dimension={dimension} onDimension={setDimension} />
      )}
    </Card>
  );
}

function DiversificationContent({
  risk,
  dimension,
  onDimension,
}: {
  risk: PortfolioRiskResponse;
  dimension: AllocationGroupResponseDimension;
  onDimension: (value: AllocationGroupResponseDimension) => void;
}) {
  const group = risk.allocations.find((item) => item.dimension === dimension);
  if (risk.allocations.length === 0) {
    return <p className="text-sm text-text-muted">Aucune position : tout est en liquidités.</p>;
  }
  return (
    <div className="flex flex-col gap-5">
      <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        <div>
          <dt className="flex items-center text-sm text-text-muted">
            Lignes effectives
            <CardHint title="Lignes effectives" text={LINES_EXPLANATION} />
          </dt>
          <dd className="font-numeric text-2xl text-text">
            {risk.exposure.effectivePositions === null
              ? "—"
              : formatNumber(risk.exposure.effectivePositions, 1)}
          </dd>
        </div>
        <div>
          <dt className="flex items-center text-sm text-text-muted">
            Ratio de diversification
            <CardHint title="Ratio de diversification" text={RATIO_EXPLANATION} />
          </dt>
          <dd className="font-numeric text-2xl text-text">
            {risk.diversificationRatio === null ? "—" : formatNumber(risk.diversificationRatio, 2)}
          </dd>
        </div>
        <div className="col-span-2 sm:col-span-1">
          <dt className="text-sm text-text-muted">Plus corrélées</dt>
          <dd className="flex flex-col text-sm text-text">
            {risk.topCorrelations.length === 0
              ? "—"
              : risk.topCorrelations.map((pair) => (
                  <span key={`${pair.first}-${pair.second}`} className="font-numeric">
                    {pair.first} · {pair.second} : {formatNumber(pair.correlation, 2)}
                  </span>
                ))}
          </dd>
        </div>
      </dl>
      <SegmentedControl<AllocationGroupResponseDimension>
        label="Répartition par"
        value={dimension}
        onChange={onDimension}
        options={DIMENSIONS}
      />
      {group !== undefined && (
        <ul
          aria-label={`Répartition par ${labelOf(dimension).toLowerCase()}`}
          className="flex flex-col gap-3"
        >
          {group.lines.slice(0, SHOWN_LINES).map((line) => (
            <li key={line.key} className="flex flex-col gap-1">
              <span className="flex items-baseline justify-between gap-3 text-sm">
                <span className="text-text">{line.label}</span>
                <span className="font-numeric text-text">{formatRate(line.weight, 1)}</span>
              </span>
              <span aria-hidden="true" className="block h-2 w-full rounded-full bg-surface-2">
                <span
                  className={classNames(
                    "block h-2 rounded-full",
                    line.key === CASH_KEY ? "bg-text-muted" : "bg-[var(--chart-1)]",
                  )}
                  style={{ width: `${String(Math.min(100, line.weight * 100))}%` }}
                />
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
