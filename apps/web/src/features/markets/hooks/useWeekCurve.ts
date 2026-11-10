import { useGetOverviewSeries } from "@/shared/lib/api/generated/market-engine";

/** Une courbe de la semaine change peu : relue toutes les 5 minutes au plus. */
const WEEK_CURVE_STALE_TIME_MS = 5 * 60_000;

/**
 * La forme de la semaine d'un instrument (EXT-68) : les points de la période « 1 semaine » du
 * serveur (clôtures et dernier cours), pour une mini-courbe dans une carte ou une ligne.
 */
export function useWeekCurve(symbol: string) {
  const result = useGetOverviewSeries(
    symbol,
    { period: "ONE_WEEK" },
    { query: { staleTime: WEEK_CURVE_STALE_TIME_MS } },
  );
  const series = result.data?.status === 200 ? result.data.data : null;
  return {
    values: series?.points.map((point) => point.value) ?? [],
    changeRatio: series?.changeRatio ?? null,
    isLoading: result.isPending,
  };
}
