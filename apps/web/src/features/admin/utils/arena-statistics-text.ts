import { formatDateTime, formatNumber, formatPoints } from "@/shared/i18n/format";
import type {
  ChallengeAdoptionResponse,
  CompetitionActivityResponse,
  CompetitionActivityResponseStatus,
} from "@/shared/lib/api/generated/core-api";

export const ARENA_STATUS_LABELS: Record<CompetitionActivityResponseStatus, string> = {
  UPCOMING: "À venir",
  RUNNING: "En cours",
  FINISHED: "Terminé",
  ARCHIVED: "Archivé",
};

/** « Du 05/11/2026 09:00 au 12/11/2026 09:00 » */
export function competitionPeriodText(competition: CompetitionActivityResponse): string {
  return `Du ${formatDateTime(competition.startsAt)} au ${formatDateTime(competition.endsAt)}`;
}

/** « 3 sur 5 » ; « — » sans inscrit */
export function tradingParticipantsText(competition: CompetitionActivityResponse): string {
  if (competition.participants === 0) {
    return "—";
  }
  return `${formatNumber(competition.tradingParticipants, 0)} sur ${formatNumber(competition.participants, 0)}`;
}

/**
 * Score final en points ; « figé à la fin » tant que le classement ne l'est pas ; « — » quand
 * aucun score ne viendra (aucun inscrit, ou concours archivé avant d'être classé).
 */
export function finalScoreText(
  competition: CompetitionActivityResponse,
  score: number | null,
): string {
  if (score !== null) {
    return formatPoints(score);
  }
  return competition.participants === 0 || competition.status === "ARCHIVED"
    ? "—"
    : "figé à la fin";
}

/**
 * « À retenir » des défis : le plus réussi, et ceux que personne n'a encore réussis. Les défis
 * arrivent dans l'ordre de l'Arène ; à égalité, le premier de cet ordre.
 */
export function challengesTakeaway(challenges: ChallengeAdoptionResponse[]): string {
  const mostAchieved = challenges.reduce<ChallengeAdoptionResponse | undefined>(
    (best, challenge) =>
      best === undefined || challenge.accounts > best.accounts ? challenge : best,
    undefined,
  );
  if (mostAchieved === undefined || mostAchieved.accounts === 0) {
    return "Aucun défi réussi pour l'instant.";
  }
  const accounts =
    mostAchieved.accounts === 1 ? "1 compte" : `${formatNumber(mostAchieved.accounts, 0)} comptes`;
  const lead = `Le défi le plus réussi : « ${mostAchieved.title} », par ${accounts}.`;
  const untouched = challenges.filter((challenge) => challenge.accounts === 0);
  if (untouched.length === 0) {
    return lead;
  }
  const names = untouched.map((challenge) => `« ${challenge.title} »`).join(", ");
  return `${lead} Personne n'a encore réussi ${names}.`;
}
