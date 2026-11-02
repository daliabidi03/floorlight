import { useListCourses } from "@/shared/lib/api/generated/core-api";

/** Les trois parcours de l'Académie et le plan de leurs leçons (FOR-01). */
export function useCourses() {
  const query = useListCourses();
  return {
    courses: query.data?.status === 200 ? query.data.data.courses : null,
    isLoading: query.isPending,
    error: query.error,
    retry: () => void query.refetch(),
  };
}
