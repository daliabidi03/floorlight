import { formatDate, formatNumber } from "@/shared/i18n/format";
import type { ChallengeResponse } from "@/shared/lib/api/generated/core-api";

/** « 3 sur 5 » */
export function progressText(challenge: ChallengeResponse): string {
  return `${formatNumber(challenge.progress, 0)} sur ${formatNumber(challenge.target, 0)}`;
}

/** « Gagné le 03/11/2026 », ou « Badge à gagner ». */
export function badgeStatusText(challenge: ChallengeResponse): string {
  return challenge.achievedAt === null
    ? "Badge à gagner"
    : `Gagné le ${formatDate(challenge.achievedAt)}`;
}

/** « 4 badges sur 9 », « 1 badge sur 9 » */
export function badgeCountText(badgeCount: number, total: number): string {
  const badges = badgeCount <= 1 ? "badge" : "badges";
  return `${formatNumber(badgeCount, 0)} ${badges} sur ${formatNumber(total, 0)}`;
}
