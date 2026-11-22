import { useGetMarketJob } from "@/shared/lib/api/generated/market-engine";

const MS_PER_SECOND = 1000;

/**
 * La durée du calcul d'un backtest, lue sur son job (EXT-232, barre d'état) : de son départ à sa
 * fin, en secondes ; null si le job n'est plus lisible ou n'a pas ces deux dates. Lu une fois.
 */
export function useBacktestJobDuration(jobId: string): number | null {
  const query = useGetMarketJob(jobId, { query: { staleTime: Infinity, retry: false } });
  const job = query.data?.status === 200 ? query.data.data : null;
  if (job?.startedAt == null || job.finishedAt == null) {
    return null;
  }
  return (Date.parse(job.finishedAt) - Date.parse(job.startedAt)) / MS_PER_SECOND;
}
