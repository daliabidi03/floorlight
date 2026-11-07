import { useQuery } from "@tanstack/react-query";

import { screenInstruments } from "@/shared/lib/api/generated/market-engine";

/** Le filtre de conformité islamique sur ces positions (EXT-05). */
export function useIslamicScreening(symbols: readonly string[]) {
  const sorted = [...symbols].sort();
  const query = useQuery({
    queryKey: ["islamic-screening", sorted],
    queryFn: () => screenInstruments({ symbols: sorted }),
    enabled: sorted.length > 0,
  });
  return {
    screening: query.data?.status === 200 ? query.data.data : null,
    isLoading: sorted.length > 0 && query.isPending,
    error: query.error,
    retry: () => void query.refetch(),
  };
}
