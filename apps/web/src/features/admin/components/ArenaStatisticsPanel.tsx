import { toProblem } from "@/shared/lib/api/problem";
import { ErrorState } from "@/shared/ui/ErrorState";
import { KpiCard } from "@/shared/ui/KpiCard";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useArenaStatistics } from "../hooks/useArenaStatistics";
import { count } from "../utils/statistics-text";
import { ArenaCompetitionsCard } from "./ArenaCompetitionsCard";
import { ChallengeAdoptionCard } from "./ChallengeAdoptionCard";
import { StatisticsFiltersBar } from "./StatisticsFiltersBar";

/**
 * Statistiques de l'Arène (ADM-11, ADR-026 D8) : quatre nombres, les concours, puis les défis.
 * Mêmes filtres que la vue d'ensemble ; un nouveau calcul garde l'image précédente.
 */
export function ArenaStatisticsPanel() {
  const statistics = useArenaStatistics();
  const data = statistics.statistics;
  return (
    <div className="flex flex-col gap-4">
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
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard label="Concours en cours" value={count(data.runningCompetitions)} />
            <KpiCard label="Concours à venir" value={count(data.upcomingCompetitions)} />
            <KpiCard
              label={`Inscriptions sur ${statistics.period} jours`}
              value={count(data.entries)}
            />
            <KpiCard
              label={`Badges gagnés sur ${statistics.period} jours`}
              value={count(data.badgesAwarded)}
            />
          </div>
          <ArenaCompetitionsCard competitions={data.competitions} />
          <ChallengeAdoptionCard challenges={data.challenges} />
        </div>
      )}
    </div>
  );
}
