import type { JobResponse } from "@/shared/lib/api/generated/ai-service";
import { useListMyAiJobs } from "@/shared/lib/api/generated/ai-service";
import { useListMyMarketJobs } from "@/shared/lib/api/generated/market-engine";
import { useListMyRiskLabJobs } from "@/shared/lib/api/generated/risk-lab";

import type { ServiceJob } from "../utils/analysis-index";

/** Un calcul en file ou en cours : la liste se relit à ce rythme jusqu'à ce qu'il aboutisse. */
const ACTIVE_REFRESH_MS = 5_000;

function isActive(jobs: JobResponse[] | undefined): boolean {
  return (jobs ?? []).some((job) => job.status === "QUEUED" || job.status === "RUNNING");
}

interface MyJobsAccess {
  canUseAi: boolean;
  canUseRiskLab: boolean;
  /**
   * Faux tant que « Mes analyses » lit ses listes groupées (ADR-094) : les calculs du moteur et de
   * l'IA y arrivent déjà, ils ne sont pas demandés une seconde fois.
   */
  areGroupedReadsDone?: boolean;
}

/**
 * Mes derniers calculs des trois services (EXT-30), pour leur statut : en file, en cours, échoué
 * ou annulé. Chaque service n'est lu que si le compte peut y lancer un calcul.
 */
export function useMyJobs({ canUseAi, canUseRiskLab, areGroupedReadsDone = true }: MyJobsAccess) {
  const market = useListMyMarketJobs({
    query: {
      enabled: areGroupedReadsDone,
      refetchInterval: (query) =>
        isActive(query.state.data?.status === 200 ? query.state.data.data : undefined)
          ? ACTIVE_REFRESH_MS
          : false,
    },
  });
  const ai = useListMyAiJobs({
    query: {
      enabled: canUseAi && areGroupedReadsDone,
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
  const lists: ServiceJob[][] = [
    (market.data?.status === 200 ? market.data.data : []).map((job) => ({
      ...job,
      service: "market-engine" as const,
    })),
    (ai.data?.status === 200 ? ai.data.data : []).map((job) => ({
      ...job,
      service: "ai-service" as const,
    })),
    (riskLab.data?.status === 200 ? riskLab.data.data : []).map((job) => ({
      ...job,
      service: "risk-lab" as const,
    })),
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
