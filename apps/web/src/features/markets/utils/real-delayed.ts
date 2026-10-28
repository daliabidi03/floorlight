import type { RealDelayedResponse } from "@/shared/lib/api/generated/market-engine";
import { formatTime } from "@/shared/i18n/format";

const FALLBACK_REASONS: Record<NonNullable<RealDelayedResponse["fallbackReason"]>, string> = {
  QUOTA: "le fournisseur refuse de nouvelles questions (quota atteint)",
  UNAVAILABLE: "le fournisseur ne répond plus",
};

/** Repli en cours sur le mode Simulé (ADR-007 D17) : null s'il n'y en a pas. */
export function fallbackExplanation(
  realDelayed: RealDelayedResponse | null | undefined,
  timezone: string,
): string | null {
  if (realDelayed?.fallbackReason == null) {
    return null;
  }
  const retry =
    realDelayed.retryAt === null
      ? ""
      : ` Prochain essai à ${formatTime(new Date(realDelayed.retryAt), timezone)}.`;
  return `Repli sur le mode Simulé : ${FALLBACK_REASONS[realDelayed.fallbackReason]}. Les nouveaux prix sont simulés, à partir des derniers cours réels.${retry}`;
}
