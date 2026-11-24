import { formatAmount, MINOR_UNITS, type ReferenceCurrency } from "@/shared/i18n/currencies";
import { formatDate } from "@/shared/i18n/format";
import { toProblem } from "@/shared/lib/api/problem";
import { Card } from "@/shared/ui/Card";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { KpiCard } from "@/shared/ui/KpiCard";
import { Skeleton } from "@/shared/ui/Skeleton";
import { MoreDetails } from "@/shared/ui/MoreDetails";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";
import { TermLabel } from "@/shared/ui/TermLabel";
import { trendOf } from "@/shared/lib/trend";

import { usePortfolioPerformance } from "../hooks/usePortfolioPerformance";
import {
  chartPoints,
  orderedReturns,
  PERIOD_LABELS,
  performanceTakeaway,
  signedRate,
} from "../utils/performance-curve";
import { RiskDataBadges } from "./RiskDataBadges";
import { ValueChart } from "./ValueChart";

/** Un gain ou une perte avec son signe écrit : « +39,10 USD », « -12,40 USD ». */
function signedMoney(amount: string, currency: ReferenceCurrency): string {
  return `${Number(amount) > 0 ? "+" : ""}${formatAmount(amount, currency)}`;
}

/**
 * Performance du portefeuille (UI-05) : courbe de valeur face à l'indice de référence, rendements
 * de 1 jour à depuis le début, P&L réalisé et latent.
 */
export function PerformanceCard({
  portfolioId,
  currency,
  title = "Performance",
}: {
  portfolioId: string;
  currency: ReferenceCurrency;
  /** Au tableau de bord, la question à laquelle la carte répond. */
  title?: string;
}) {
  const { performance, isLoading, error, retry } = usePortfolioPerformance(portfolioId);
  const problem = error === null ? null : toProblem(error);
  const takeaway = performance === null ? null : performanceTakeaway(performance);
  const youngerThan = performance?.returns.find(
    (result) => result.isSinceStart && result.period !== "SINCE_START",
  );
  return (
    <Card
      title={title}
      description="Valeur du portefeuille chaque jour ouvré, aux clôtures, depuis l'ouverture ou la dernière réinitialisation ; l'indice de référence part de la même valeur."
    >
      {isLoading && <Skeleton className="h-72 w-full" />}
      {problem !== null && (
        <ErrorState
          message={problem.detail}
          correlationId={problem.correlationId}
          onRetry={retry}
        />
      )}
      {performance !== null && (
        <div className="flex flex-col gap-4">
          <RiskDataBadges risk={performance} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <KpiCard
              label="P&L réalisé"
              glossaryCode="realized-pnl"
              value={signedMoney(performance.realizedPnl, currency)}
              valueTrend={trendOf(Number(performance.realizedPnl))}
              period="ventes depuis le début"
            />
            <KpiCard
              label="P&L latent"
              glossaryCode="unrealized-pnl"
              value={signedMoney(performance.unrealizedPnl, currency)}
              valueTrend={trendOf(Number(performance.unrealizedPnl))}
              period={
                performance.isUnrealizedComplete
                  ? "positions ouvertes, au dernier cours"
                  : "un cours manque : une position n'est pas comptée"
              }
            />
          </div>
          {performance.points.length === 0 && (
            <EmptyState
              title="Pas encore de courbe"
              description="La courbe apparaît dès qu'une clôture est connue pour chaque instrument détenu."
            />
          )}
          {performance.points.length === 1 && (
            <p className="text-sm text-text-muted">
              Une seule journée pour l'instant : la courbe se dessine à partir du deuxième jour
              ouvré.
            </p>
          )}
          {performance.points.length > 1 && (
            <>
              <div className="flex flex-wrap gap-4 text-sm text-text-muted" aria-hidden="true">
                <span className="inline-flex items-center gap-2">
                  <span className="inline-block h-0.5 w-6 bg-chart-1" /> Portefeuille
                </span>
                <span className="inline-flex items-center gap-2">
                  <span className="inline-block w-6 border-t-2 border-dashed border-chart-2" />
                  {performance.benchmark.name} ({performance.benchmark.symbol}), ramené au même
                  départ
                </span>
              </div>
              <ValueChart
                points={chartPoints(performance.points)}
                benchmarkPoints={chartPoints(performance.benchmarkPoints)}
                decimals={MINOR_UNITS[currency]}
                description={`Valeur du portefeuille en ${currency} du ${formatDate(performance.points[0]?.day ?? "")} à aujourd'hui, ligne pleine, et ${performance.benchmark.name} ramené au même départ, en tirets.`}
              />
            </>
          )}
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <caption className="sr-only">
                Rendement du portefeuille et de l'indice par période
              </caption>
              <thead>
                <tr className="text-left text-text-muted">
                  <th scope="col" className="p-2 font-medium">
                    <TermLabel label="Période" code="period-return" />
                  </th>
                  <th scope="col" className="p-2 text-right font-medium">
                    Portefeuille
                  </th>
                  <th scope="col" className="p-2 text-right font-medium">
                    <TermLabel label={performance.benchmark.name} code="benchmark-index" />
                  </th>
                </tr>
              </thead>
              <tbody>
                {orderedReturns(performance.returns).map((result) => (
                  <tr key={result.period} className="border-t border-border">
                    <th scope="row" className="p-2 text-left font-normal">
                      {PERIOD_LABELS[result.period]}
                      {result.isSinceStart && result.period !== "SINCE_START" && (
                        <span className="block text-xs text-text-muted">dès l'ouverture</span>
                      )}
                    </th>
                    <td className="p-2 text-right font-numeric">
                      {signedRate(result.portfolioReturn)}
                    </td>
                    <td className="p-2 text-right font-numeric">
                      {/* Sans clôture de l'indice aujourd'hui, pas de 0,00 % trompeur (AUD-23) */}
                      {result.benchmarkReturn === null
                        ? result.period === "ONE_DAY"
                          ? "pas encore de cours"
                          : "—"
                        : signedRate(result.benchmarkReturn)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {youngerThan !== undefined && (
            <p className="text-xs text-text-muted">
              « Dès l'ouverture » : le portefeuille est plus jeune que la période, son rendement
              part du {formatDate(youngerThan.startDay)}.
            </p>
          )}
          {takeaway !== null && <TakeawayLine>{takeaway}</TakeawayLine>}
          <MoreDetails label="Méthode et sources">
            {performance.benchmark.isClosestAvailable && (
              <p className="text-xs text-text-muted">
                Pas d'indice dans la devise du portefeuille : le plus proche est pris, sans l'effet
                du change.
              </p>
            )}
            {performance.sources.length > 0 && (
              <p className="text-xs text-text-muted">
                Sources :{" "}
                {performance.sources
                  .map((source) => `${source.name} (${source.licence})`)
                  .join(" ; ")}
              </p>
            )}
          </MoreDetails>
        </div>
      )}
    </Card>
  );
}
