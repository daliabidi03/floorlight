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
 * Fil interrompu pour toute la plateforme (EXT-56) : aucun fournisseur ne répond. Chaque instrument
 * garde son dernier vrai cours, avec son heure ; aucun prix simulé ne le remplace. Null tant qu'un
 * fournisseur au moins répond : les instruments des autres le disent un par un.
 */
export function interruptionExplanation(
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
  return `Fil interrompu : ${reasons.join(" ; ")}. Chaque instrument garde son dernier vrai cours, avec son heure ; aucun prix simulé ne le remplace.${retry}`;
}
