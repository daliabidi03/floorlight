import { useGetDaliUsage } from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";

/** L'usage de Dali (EXT-116) : des compteurs seulement, jamais un titre ni un message. */
export function useDaliUsage() {
  const query = useGetDaliUsage();
  return {
    usage: query.data?.status === 200 ? query.data.data : null,
    problem: query.error === null ? null : toProblem(query.error).detail,
    retry: () => void query.refetch(),
  };
}
