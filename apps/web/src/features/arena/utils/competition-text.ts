import { formatAmount } from "@/shared/i18n/currencies";
import { formatDateTime, formatNumber } from "@/shared/i18n/format";
import type {
  CompetitionResponse,
  CompetitionResponseStatus,
  LeaderboardResponse,
} from "@/shared/lib/api/generated/core-api";

export const STATUS_LABELS: Record<CompetitionResponseStatus, string> = {
  UPCOMING: "À venir",
  RUNNING: "En cours",
  FINISHED: "Terminé",
};

/** L'ordre de la liste : ceux qui se jouent, puis ceux qui arrivent, puis les terminés. */
export const STATUS_ORDER: CompetitionResponseStatus[] = ["RUNNING", "UPCOMING", "FINISHED"];

export function competitionPath(competitionId: string): string {
  return `/arena/competitions/${competitionId}`;
}

/** « Du 05/11/2026 09:00 au 12/11/2026 09:00 » */
export function periodText(competition: CompetitionResponse): string {
  return `Du ${formatDateTime(competition.startsAt)} au ${formatDateTime(competition.endsAt)}`;
}

export function capitalText(competition: CompetitionResponse): string {
  return formatAmount(competition.initialCapital, competition.referenceCurrency);
}

/** 1 → « 1er », 2 → « 2e » */
export function rankText(rank: number): string {
  return rank === 1 ? "1er" : `${formatNumber(rank, 0)}e`;
}

export function participantsText(count: number): string {
  if (count === 0) {
    return "Aucun inscrit";
  }
  return count === 1 ? "1 inscrit" : `${formatNumber(count, 0)} inscrits`;
}

/** Où j'en suis : pas inscrit, inscrit, ou classé à la fin. */
export function myEntryText(competition: CompetitionResponse): string | null {
  const entry = competition.myEntry;
  if (entry === null) {
    return null;
  }
  if (entry.finalRank !== null) {
    return `Classé ${rankText(entry.finalRank)} sur ${formatNumber(competition.participantCount, 0)}`;
  }
  return `Inscrit le ${formatDateTime(entry.joinedAt)}`;
}

/** D'où viennent les valeurs du classement : figées à la fin, ou celles du moment. */
export function asOfText(leaderboard: LeaderboardResponse): string {
  return leaderboard.isFinal
    ? `Figé à la fin du concours, le ${formatDateTime(leaderboard.asOf)}.`
    : `Valeurs du ${formatDateTime(leaderboard.asOf)}, relues chaque minute.`;
}

const MONTH = new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric" });

/** Le calendrier (EXT-155) : les concours à venir ou en cours, par mois de début, dans l'ordre. */
export function byMonth(
  competitions: CompetitionResponse[],
): { month: string; competitions: CompetitionResponse[] }[] {
  const months = new Map<string, CompetitionResponse[]>();
  for (const competition of [...competitions].sort((first, second) =>
    first.startsAt.localeCompare(second.startsAt),
  )) {
    const month = MONTH.format(new Date(competition.startsAt));
    months.set(month, [...(months.get(month) ?? []), competition]);
  }
  return [...months.entries()].map(([month, items]) => ({ month, competitions: items }));
}
