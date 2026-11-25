import type { LearnerResponse } from "@/shared/lib/api/generated/core-api";

const MILLISECONDS_PER_DAY = 86_400_000;

/** Le filtre « Activité » du Suivi des apprenants (EXT-239 § 7.4). */
export type ActivityFilter = "ALL" | "ACTIVE" | "INACTIVE" | "STRUGGLING";

/**
 * Actif : une dernière activité de moins de `windowDays` jours, la règle même de core-api
 * (`ClassroomOverview`, fenêtre rendue par `/learners/overview`) ; l'écran et l'indicateur
 * comptent donc pareil. Jamais actif : aucune activité enregistrée.
 */
export function isActive(learner: LearnerResponse, windowDays: number, now: Date): boolean {
  if (learner.lastActivityAt === null) {
    return false;
  }
  return (
    now.getTime() - new Date(learner.lastActivityAt).getTime() <= windowDays * MILLISECONDS_PER_DAY
  );
}

/** Les apprenants qui passent la recherche et le filtre, dans l'ordre reçu. */
export function filterLearners(
  learners: LearnerResponse[],
  {
    query,
    activity,
    windowDays,
    strugglingIds,
    now,
    normalize,
  }: {
    query: string;
    activity: ActivityFilter;
    windowDays: number;
    strugglingIds: ReadonlySet<string>;
    now: Date;
    normalize: (text: string) => string;
  },
): LearnerResponse[] {
  const wanted = normalize(query);
  return learners.filter((learner) => {
    if (!normalize(learner.displayName).includes(wanted)) {
      return false;
    }
    switch (activity) {
      case "ALL":
        return true;
      case "ACTIVE":
        return isActive(learner, windowDays, now);
      case "INACTIVE":
        return !isActive(learner, windowDays, now);
      case "STRUGGLING":
        return strugglingIds.has(learner.userId);
    }
  });
}

/**
 * L'ordre par défaut du tableau, fixe et dit à l'écran : le plus récemment actif en tête, puis
 * ceux qui n'ont encore rien fait ; à égalité, par pseudonyme. Les en-têtes trient autrement.
 */
export function byRecentActivity(learners: LearnerResponse[]): LearnerResponse[] {
  return [...learners].sort((first, second) => {
    if (first.lastActivityAt !== second.lastActivityAt) {
      if (first.lastActivityAt === null) {
        return 1;
      }
      if (second.lastActivityAt === null) {
        return -1;
      }
      return second.lastActivityAt.localeCompare(first.lastActivityAt);
    }
    return first.displayName.localeCompare(second.displayName, "fr");
  });
}
