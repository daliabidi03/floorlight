import { useGetPublicSampleLesson } from "@/shared/lib/api/generated/core-api";

/** La leçon d'exemple change avec la publication d'une leçon : relue toutes les 5 minutes au plus. */
const STALE_TIME_MS = 5 * 60_000;

/** La leçon d'exemple d'un visiteur (EXT-97) : la première du premier parcours, en lecture. */
export function useSampleLesson() {
  const query = useGetPublicSampleLesson({ query: { staleTime: STALE_TIME_MS } });
  return {
    lesson: query.data?.status === 200 ? query.data.data : null,
    hasError: query.isError,
    retry: () => void query.refetch(),
  };
}
