import { useMemo, useState } from "react";

import { formatAmount, MINOR_UNITS, type ReferenceCurrency } from "@/shared/i18n/currencies";
import { formatDate } from "@/shared/i18n/format";
import type { PeriodPerformanceResponsePeriod } from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";
import { classNames } from "@/shared/lib/class-names";
import { trendOf } from "@/shared/lib/trend";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { ErrorState } from "@/shared/ui/ErrorState";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";
import { Skeleton } from "@/shared/ui/Skeleton";

import { usePortfolioPerformance } from "../hooks/usePortfolioPerformance";
import {
  chartPoints,
  PERIOD_LABELS,
  SHORT_PERIOD_LABELS,
  shownReturns,
  signedRate,
} from "../utils/performance-curve";
import { PerformanceReturnsPanel } from "./PerformanceReturnsPanel";
import { RiskDataBadges } from "./RiskDataBadges";
import { ValueChart } from "./ValueChart";

/** Plus basse que la carte complète : les positions restent dans le premier écran. */
const COMPACT_CHART_HEIGHT = 168;
const TONE_TEXT = { up: "text-gain-text", down: "text-loss-text", flat: "text-text" } as const;

function signedMoney(amount: string, currency: ReferenceCurrency): string {
  return `${Number(amount) > 0 ? "+" : ""}${formatAmount(amount, currency)}`;
}

/**
 * La performance en compact, à côté des positions (EXT-243, A.2 n° 2, ADR-012) : la courbe de valeur
 * face à l'indice, le rendement de la période choisie, le P&L réalisé et latent. Le tableau complet
 * des rendements, la méthode et les sources s'ouvrent dans un volet.
 */
export function PerformanceCompactCard({
  portfolioId,
  currency,
}: {
  portfolioId: string;
  currency: ReferenceCurrency;
}) {
  const { performance, isLoading, error, retry } = usePortfolioPerformance(portfolioId);
  const problem = error === null ? null : toProblem(error);
  const [chosen, setChosen] = useState<PeriodPerformanceResponsePeriod>("SINCE_START");
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const returns = performance === null ? [] : shownReturns(performance.returns);
  const period = returns.find((result) => result.period === chosen) ?? returns.at(-1);
  const points = useMemo(
    () => (performance === null ? [] : chartPoints(performance.points)),
    [performance],
  );
  const benchmarkPoints = useMemo(
    () => (performance === null ? [] : chartPoints(performance.benchmarkPoints)),
    [performance],
  );
  return (
    <Card title="Performance">
      {isLoading && <Skeleton className="h-80 w-full" />}
      {problem !== null && (
        <ErrorState
          message={problem.detail}
          correlationId={problem.correlationId}
          onRetry={retry}
        />
      )}
      {performance !== null && (
        <div className="flex flex-col gap-3">
          <RiskDataBadges risk={performance} />
          {returns.length > 0 && period !== undefined && (
            <>
              <SegmentedControl
                label="Période du rendement"
                size="compact"
                value={period.period}
                options={returns.map((result) => ({
                  value: result.period,
                  label: SHORT_PERIOD_LABELS[result.period],
                  accessibleName: PERIOD_LABELS[result.period],
                }))}
                onChange={setChosen}
              />
              <dl className="grid grid-cols-2 gap-3" aria-live="polite">
                <div className="min-w-0">
                  <dt className="text-xs text-text-muted">
                    Portefeuille, {PERIOD_LABELS[period.period].toLowerCase()}
                  </dt>
                  <dd
                    className={classNames(
                      "font-numeric text-xl",
                      TONE_TEXT[trendOf(period.portfolioReturn)],
                    )}
                  >
                    {signedRate(period.portfolioReturn)}
                  </dd>
                </div>
                <div className="min-w-0">
                  <dt className="truncate text-xs text-text-muted">{performance.benchmark.name}</dt>
                  <dd className="font-numeric text-xl text-text">
                    {period.benchmarkReturn === null ? "—" : signedRate(period.benchmarkReturn)}
                  </dd>
                </div>
              </dl>
            </>
          )}
          {points.length > 1 ? (
            <ValueChart
              points={points}
              benchmarkPoints={benchmarkPoints}
              decimals={MINOR_UNITS[currency]}
              height={COMPACT_CHART_HEIGHT}
              description={`Valeur du portefeuille en ${currency} du ${formatDate(performance.points[0]?.day ?? "")} à aujourd'hui, ligne pleine, et ${performance.benchmark.name} ramené au même départ, en tirets.`}
            />
          ) : (
            <p className="text-sm text-text-muted">
              La courbe se dessine à partir du deuxième jour ouvré connu pour chaque instrument
              détenu.
            </p>
          )}
          <dl className="grid grid-cols-2 gap-3 border-t border-hairline pt-3">
            <div className="min-w-0">
              <dt className="text-xs text-text-muted">P&amp;L réalisé</dt>
              <dd className="font-numeric text-sm text-text">
                {signedMoney(performance.realizedPnl, currency)}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-xs text-text-muted">P&amp;L latent</dt>
              <dd className="font-numeric text-sm text-text">
                {signedMoney(performance.unrealizedPnl, currency)}
                {!performance.isUnrealizedComplete && (
                  <span className="block text-xs text-text-muted">un cours manque</span>
                )}
              </dd>
            </div>
          </dl>
          <div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setIsPanelOpen(true);
              }}
            >
              Tous les rendements
            </Button>
          </div>
          <PerformanceReturnsPanel
            performance={performance}
            open={isPanelOpen}
            onOpenChange={setIsPanelOpen}
          />
        </div>
      )}
    </Card>
  );
}
