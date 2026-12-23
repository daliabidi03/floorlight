import { ChartNoAxesColumn } from "lucide-react";

import { formatDayIn } from "@/shared/i18n/format";
import type { StatisticsResponse } from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";
import { Button } from "@/shared/ui/Button";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { FoldedPanel } from "@/shared/ui/FoldedPanel";
import { KpiCard } from "@/shared/ui/KpiCard";
import { Skeleton } from "@/shared/ui/Skeleton";

import { usePlatformStatistics } from "../hooks/usePlatformStatistics";
import { STATISTICS_REFRESH_INTERVAL_MS } from "../hooks/useClientPerformances";
import { count } from "../utils/statistics-text";
import { ActiveClientsCard } from "./ActiveClientsCard";
import { DaliUsageCard } from "./DaliUsageCard";
import { ModuleUsageCard } from "./ModuleUsageCard";
import { OrdersPerDayCard } from "./OrdersPerDayCard";
import { PerformanceDistributionCard } from "./PerformanceDistributionCard";
import { RiskAlertsCard } from "./RiskAlertsCard";
import { StatisticsFiltersBar } from "./StatisticsFiltersBar";
import { TopInstrumentsCard } from "./TopInstrumentsCard";
import { TradedAmountsCard } from "./TradedAmountsCard";

/** Aucun client, aucun ordre, aucun rendement : les mêmes zéros ne se répètent pas de carte en carte. */
function hasNoActivity(data: StatisticsResponse): boolean {
  return (
    data.activeClients.last30Days === 0 &&
    data.topInstruments.length === 0 &&
    data.days.every((day) => day.ordersPlaced === 0) &&
    data.performance.every((bucket) => bucket.clients === 0)
  );
}

const MILLISECONDS_PER_SECOND = 1000;
const MILLISECONDS_PER_DAY = 86_400_000;

/** La limite des jours clos est minuit UTC : le dernier jour clos est la veille, en UTC. */
function lastClosedDay(closedUntil: string): string {
  return formatDayIn(new Date(Date.parse(closedUntil) - MILLISECONDS_PER_DAY), "UTC");
}

/**
 * Statistiques globales (ADM-11) : quatre nombres en haut, le graphique principal (les ordres),
 * puis le détail. Filtres sur une ligne au-dessus ; un nouveau calcul garde l'image précédente.
 */
export function StatisticsOverview() {
  const statistics = usePlatformStatistics();
  const data = statistics.statistics;
  return (
    <div className="flex flex-col gap-4">
      {/* Le titre de la zone, lu par les lecteurs d'écran : les graphiques (h3) suivent un h2, pas
      le h1 directement (WCAG 1.3.1, AUD-36) ; l'onglet visible le dit déjà */}
      <h2 className="sr-only">Vue d'ensemble de l'usage</h2>
      <StatisticsFiltersBar
        period={statistics.period}
        onPeriodChange={statistics.setPeriod}
        population={statistics.population}
        onPopulationChange={statistics.setPopulation}
      />
      {statistics.isLoading && (
        <div aria-busy="true" className="flex flex-col gap-3">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-72 w-full" />
        </div>
      )}
      {statistics.error !== null && (
        <ErrorState
          message={toProblem(statistics.error).detail}
          correlationId={toProblem(statistics.error).correlationId}
          onRetry={statistics.retry}
        />
      )}
      {data !== null && statistics.error === null && hasNoActivity(data) && (
        <div data-primary>
          <EmptyState
            icon={ChartNoAxesColumn}
            title="Aucune activité pour ces clients"
            description={`Aucun client actif ni ordre passé sur ${String(data.days.length)} jours. Changez la période ou les clients comptés.`}
            action={
              statistics.population !== "ALL" && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    statistics.setPopulation("ALL");
                  }}
                >
                  Compter tous les clients
                </Button>
              )
            }
          />
        </div>
      )}
      {data !== null && statistics.error === null && !hasNoActivity(data) && (
        <div
          className={`flex flex-col gap-4 transition-opacity ${statistics.isRefreshing ? "opacity-60" : ""}`}
          aria-busy={statistics.isRefreshing}
        >
          {/* Les chiffres clés, objet principal de la vue d'ensemble (EXT-243, partie C) */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4" data-primary>
            <KpiCard label="Clients actifs aujourd'hui" value={count(data.activeClients.today)} />
            <KpiCard
              label="Clients actifs sur 7 jours"
              value={count(data.activeClients.last7Days)}
            />
            <KpiCard
              label="Clients actifs sur 30 jours"
              value={count(data.activeClients.last30Days)}
            />
            <KpiCard
              label={`Ordres passés sur ${String(data.days.length)} jours`}
              value={count(data.days.reduce((sum, day) => sum + day.ordersPlaced, 0))}
            />
          </div>
          <div className="grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <OrdersPerDayCard days={data.days} />
            <ActiveClientsCard days={data.days} />
          </div>
          <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-2">
            <PerformanceDistributionCard buckets={data.performance} />
            <TopInstrumentsCard instruments={data.topInstruments} />
          </div>
          <FoldedPanel title="Volumes, activité des modules et alertes de risque" mountsOnOpen>
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              <TradedAmountsCard totals={data.tradedByCurrency} days={data.volumes} />
              <RiskAlertsCard alerts={data.riskAlerts} />
              <ModuleUsageCard modules={data.moduleUsage} />
              <DaliUsageCard />
            </div>
          </FoldedPanel>
          <p className="text-xs text-text-muted">
            Jours en UTC. Les jours jusqu'au {lastClosedDay(data.closedUntil)} inclus sont rangés
            chaque nuit ; la suite est calculée à la demande et recalculée toutes les{" "}
            {STATISTICS_REFRESH_INTERVAL_MS / MILLISECONDS_PER_SECOND} secondes. Les rendements sont
            ceux du moment.
          </p>
        </div>
      )}
    </div>
  );
}
