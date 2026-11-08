import type { JobResponse } from "@/shared/lib/api/generated/ai-service";
import { useListMyAiJobs } from "@/shared/lib/api/generated/ai-service";
import { useListMyMarketJobs } from "@/shared/lib/api/generated/market-engine";
import { useListMyRiskLabJobs } from "@/shared/lib/api/generated/risk-lab";

/** Un calcul en file ou en cours : la liste se relit à ce rythme jusqu'à ce qu'il aboutisse. */
const ACTIVE_REFRESH_MS = 5_000;

function isActive(jobs: JobResponse[] | undefined): boolean {
  return (jobs ?? []).some((job) => job.status === "QUEUED" || job.status === "RUNNING");
}

interface MyJobsAccess {
  canUseAi: boolean;
  canUseRiskLab: boolean;
}

/**
 * Mes derniers calculs des trois services (EXT-30), pour leur statut : en file, en cours, échoué
 * ou annulé. Chaque service n'est lu que si le compte peut y lancer un calcul.
 */
export function useMyJobs({ canUseAi, canUseRiskLab }: MyJobsAccess) {
  const market = useListMyMarketJobs({
    query: {
      refetchInterval: (query) =>
        isActive(query.state.data?.status === 200 ? query.state.data.data : undefined)
          ? ACTIVE_REFRESH_MS
          : false,
    },
  });
  const ai = useListMyAiJobs({
    query: {
      enabled: canUseAi,
      refetchInterval: (query) =>
        isActive(query.state.data?.status === 200 ? query.state.data.data : undefined)
          ? ACTIVE_REFRESH_MS
          : false,
    },
  });
  const riskLab = useListMyRiskLabJobs({
    query: {
      enabled: canUseRiskLab,
      refetchInterval: (query) =>
        isActive(query.state.data?.status === 200 ? query.state.data.data : undefined)
          ? ACTIVE_REFRESH_MS
          : false,
    },
  });
  const lists = [
    market.data?.status === 200 ? market.data.data : [],
    ai.data?.status === 200 ? ai.data.data : [],
    riskLab.data?.status === 200 ? riskLab.data.data : [],
  ];
  return {
    jobs: lists.flat(),
    hasError: market.isError || ai.isError || riskLab.isError,
    retry: () => {
      void market.refetch();
      void ai.refetch();
      void riskLab.refetch();
    },
  };
}
