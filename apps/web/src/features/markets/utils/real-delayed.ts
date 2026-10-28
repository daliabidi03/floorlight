import type {
  ProviderStatusResponse,
  RealDelayedResponse,
} from "@/shared/lib/api/generated/market-engine";
import { formatTime } from "@/shared/i18n/format";

const FALLBACK_REASONS: Record<NonNullable<ProviderStatusResponse["fallbackReason"]>, string> = {
  QUOTA: "refuse de nouvelles questions (quota atteint)",
  UNAVAILABLE: "ne répond plus",
};

/** « Yahoo Finance ne répond plus », ou null si le fournisseur répond. */
export function providerFallbackReason(provider: ProviderStatusResponse): string | null {
  return provider.fallbackReason === null
    ? null
    : `${provider.name} ${FALLBACK_REASONS[provider.fallbackReason]}`;
}

/**
 * Repli de toute la plateforme sur le mode Simulé (ADR-007 D17, ADR-010) : chaque fournisseur est
 * en repli. Null tant qu'un fournisseur au moins répond : ses instruments restent réels, les
 * autres le disent un par un.
 */
export function fallbackExplanation(
  realDelayed: RealDelayedResponse | null | undefined,
  timezone: string,
): string | null {
  const providers = realDelayed?.providers ?? [];
  const reasons = providers.map(providerFallbackReason);
  if (providers.length === 0 || reasons.some((reason) => reason === null)) {
    return null;
  }
  const retries = providers
    .map((provider) => provider.retryAt)
    .filter((retryAt) => retryAt !== null)
    .sort();
  const retry =
    retries[0] === undefined
      ? ""
      : ` Prochain essai à ${formatTime(new Date(retries[0]), timezone)}.`;
  return `Repli sur le mode Simulé : ${reasons.join(" ; ")}. Les nouveaux prix sont simulés, à partir des derniers cours réels.${retry}`;
}
