import { useGetPriceMoveContext } from "@/shared/lib/api/generated/market-engine";
import { toProblem } from "@/shared/lib/api/problem";

/** Ce qui s'est dit autour d'une séance inhabituelle (EXT-10), lu à l'ouverture. */
export function usePriceMoveContext(symbol: string, day: string) {
  const query = useGetPriceMoveContext(symbol, day);
  return {
    context: query.data?.status === 200 ? query.data.data : null,
    problem: query.error === null ? null : toProblem(query.error),
    retry: () => void query.refetch(),
  };
}
