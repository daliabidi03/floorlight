import { useGetLesson } from "@/shared/lib/api/generated/core-api";

/** Une leçon complète, avec ses voisines dans son parcours. */
export function useLesson(slug: string) {
  const query = useGetLesson(slug);
  return {
    lesson: query.data?.status === 200 ? query.data.data : null,
    isLoading: query.isPending,
    error: query.error,
    retry: () => void query.refetch(),
  };
}
