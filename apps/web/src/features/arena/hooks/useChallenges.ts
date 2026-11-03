import { useListMyChallenges } from "@/shared/lib/api/generated/core-api";

/** Mes défis et mes badges (FOR-06, ADR-026 D5-D6), vérifiés par le serveur sur l'historique du compte. */
export function useChallenges() {
  const query = useListMyChallenges();
  return {
    challenges: query.data?.status === 200 ? query.data.data : null,
    error: query.error,
    retry: () => void query.refetch(),
  };
}
