import { useGetPublicAcademy } from "@/shared/lib/api/generated/core-api";

/** Le plan change avec la publication d'une leçon : relu toutes les 5 minutes au plus. */
const STALE_TIME_MS = 5 * 60_000;

/** L'aperçu public de l'Académie (ADR-029 D2) : les parcours et le plan de leurs leçons publiées. */
export function usePublicAcademy(isEnabled = true) {
  const query = useGetPublicAcademy({ query: { enabled: isEnabled, staleTime: STALE_TIME_MS } });
  return {
    courses: query.data?.status === 200 ? query.data.data.courses : null,
    hasError: query.isError,
    retry: () => void query.refetch(),
  };
}
