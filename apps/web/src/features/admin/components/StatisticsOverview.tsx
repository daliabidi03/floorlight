import { formatDayIn } from "@/shared/i18n/format";
import { toProblem } from "@/shared/lib/api/problem";
import { ErrorState } from "@/shared/ui/ErrorState";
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
      {data !== null && statistics.error === null && (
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
          <OrdersPerDayCard days={data.days} />
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <ActiveClientsCard days={data.days} />
            <PerformanceDistributionCard buckets={data.performance} />
            <TopInstrumentsCard instruments={data.topInstruments} />
            <ModuleUsageCard modules={data.moduleUsage} />
            <RiskAlertsCard alerts={data.riskAlerts} />
            <TradedAmountsCard totals={data.tradedByCurrency} days={data.volumes} />
            <DaliUsageCard />
          </div>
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
