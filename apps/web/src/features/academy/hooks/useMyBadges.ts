import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { type ChallengesResponse, useListMyChallenges } from "@/shared/lib/api/generated/core-api";

/** Mes défis et badges (FOR-06), si mon rôle concourt dans l'Arène ; rien sinon. */
export function useMyBadges(): ChallengesResponse | null {
  const canCompete = useCurrentUser().hasPermission("arena:compete");
  const challenges = useListMyChallenges({ query: { enabled: canCompete } });
  return canCompete && challenges.data?.status === 200 ? challenges.data.data : null;
}
