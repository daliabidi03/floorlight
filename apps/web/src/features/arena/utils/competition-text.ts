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

const MILLISECONDS_PER_DAY = 86_400_000;

/** La durée d'un concours, en jours entiers, lue sur ses dates : « 30 jours ». */
export function durationText(
  competition: Pick<CompetitionResponse, "startsAt" | "endsAt">,
): string {
  const days = Math.round(
    (new Date(competition.endsAt).getTime() - new Date(competition.startsAt).getTime()) /
      MILLISECONDS_PER_DAY,
  );
  return days <= 1 ? "1 jour" : `${formatNumber(days, 0)} jours`;
}

/** Ce que la simulation d'un concours garantit, la même pour tous (EXT-156, ADR-093). */
export const SIMULATION_NOTE =
  "Capital virtuel. Cours réels différés si une source existe, sinon simulés, toujours signalés.";

/**
 * L'action principale de l'Arène, une seule (docs/02 §11) : trader son concours (bouton du bandeau
 * de participation), sinon s'inscrire (bouton de la carte).
 */
export interface PrimaryAction {
  kind: "TRADE" | "JOIN";
  competitionId: string;
}

/**
 * Le seul bouton plein de la liste des concours (EXT-239 § 6.4) : trader le premier concours en
 * cours où je suis inscrit ; sinon, m'inscrire au premier qui accepte encore les inscriptions (si
 * je peux concourir) ; sinon, aucun.
 */
export function primaryActionOf(
  competitions: CompetitionResponse[],
  canJoin: boolean,
): PrimaryAction | null {
  const ordered = [...competitions].sort((first, second) =>
    first.startsAt.localeCompare(second.startsAt),
  );
  const trading = ordered.find(
    (competition) => competition.myEntry !== null && competition.status === "RUNNING",
  );
  if (trading !== undefined) {
    return { kind: "TRADE", competitionId: trading.id };
  }
  const joinable = canJoin
    ? ordered.find((competition) => competition.myEntry === null && competition.isOpenForEntries)
    : undefined;
  return joinable === undefined ? null : { kind: "JOIN", competitionId: joinable.id };
}

/** Le concours de la bande « Mon concours en cours » : en cours, et l'apprenant y est inscrit. */
export function standingCompetitionOf(
  competitions: CompetitionResponse[],
): CompetitionResponse | null {
  return (
    competitions.find(
      (competition) =>
        !competition.isArchived && competition.status === "RUNNING" && competition.myEntry !== null,
    ) ?? null
  );
}
