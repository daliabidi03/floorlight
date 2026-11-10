import type {
  MarketStatusResponse,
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

/** La dernière mise à jour des cours, et ce qu'elle désigne. */
export interface LastUpdate {
  at: string;
  label: string;
}

/**
 * « Dernière mise à jour » des cours affichés (EXT-68) : en réel différé, le dernier relevé réussi
 * d'un fournisseur ; sinon, le dernier battement du moteur de simulation ou de rejeu. Null tant
 * qu'aucun n'est connu : rien n'est affiché plutôt qu'une heure inventée.
 */
export function lastUpdateOf(status: MarketStatusResponse | null | undefined): LastUpdate | null {
  if (status === null || status === undefined) {
    return null;
  }
  if (status.mode === "REAL_DELAYED") {
    const successes = (status.realDelayed?.providers ?? [])
      .map((provider) => provider.lastSuccessAt)
      .filter((at) => at !== null)
      .sort();
    const latest = successes.at(-1);
    return latest === undefined
      ? null
      : { at: latest, label: "Dernière mise à jour des cours différés" };
  }
  if (status.heartbeatAt === null) {
    return null;
  }
  return {
    at: status.heartbeatAt,
    label:
      status.mode === "SIMULATED"
        ? "Dernier calcul des cours simulés"
        : "Dernière avancée du rejeu historique",
  };
}
