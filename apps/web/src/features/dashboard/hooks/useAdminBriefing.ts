import { keepPreviousData } from "@tanstack/react-query";

import { useDataSources } from "@/features/admin/hooks/useDataSources";
import { usePlatformSupervision } from "@/features/admin/hooks/usePlatformSupervision";
import { useGetPlatformStatistics } from "@/shared/lib/api/generated/core-api";

const STATISTICS_DAYS = 7;
const STATISTICS_REFRESH_MS = 60_000;

/** Ce qu'il faut pour voir la plateforme d'un coup d'œil (UI-02, ADM-11, ADM-12). */
export function useAdminBriefing() {
  const { supervision, isLoading: isSupervisionLoading } = usePlatformSupervision();
  const { sources, isLoading: areSourcesLoading } = useDataSources();
  // Les clients réels, comme la page Statistiques : une seule définition, une seule requête
  // (EXT-242 ; sans population, l'API comptait aussi la démonstration et les parcours)
  const statistics = useGetPlatformStatistics(
    { days: STATISTICS_DAYS, population: "REAL" },
    { query: { placeholderData: keepPreviousData, refetchInterval: STATISTICS_REFRESH_MS } },
  );
  return {
    supervision,
    sources,
    isSupervisionLoading,
    // Les deux lectures sont faites (ou en échec) : le nombre de sources à revoir est définitif
    areSourcesRead: !isSupervisionLoading && !areSourcesLoading,
    statistics: statistics.data?.status === 200 ? statistics.data.data : null,
  };
}
