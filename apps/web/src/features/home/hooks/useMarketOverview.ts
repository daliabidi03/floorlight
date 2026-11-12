import { keepPreviousData } from "@tanstack/react-query";

import { useSession } from "@/features/auth/hooks/useSession";
import {
  type AssetClass,
  type OverviewPeriod,
  useGetMarketSummary,
  useGetPublicMarketSummary,
  useListMarketMovers,
  useListPublicMarketMovers,
} from "@/shared/lib/api/generated/market-engine";

/** Les variations suivent le direct : relues toutes les 30 s, comme le résumé côté serveur. */
const LIVE_REFRESH_MS = 30_000;
/** Cinq lignes par classement : la bande tient sur un écran. */
export const MOVERS_PER_RANKING = 5;

/**
 * Connecté, l'utilisateur lit tous les instruments ; un visiteur lit les routes publiques, où les
 * cours d'un fournisseur tiers ne sont pas donnés (ADR-015 D2, ADR-022 D1). Rien n'est demandé tant
 * que la session n'est pas connue : un visiteur ne verrait pas les chiffres « réservés » arriver.
 * Rien non plus tant que la bande est loin de l'écran (`isEnabled`, ADR-015 D8).
 */
function useAudience(isEnabled: boolean) {
  const status = useSession();
  return { isKnown: status !== "checking" && isEnabled, isSignedIn: status === "authenticated" };
}

/** Indices majeurs, dinar, euro, or, pétrole et taux à 10 ans sur une période. */
export function useMarketSummary(period: OverviewPeriod, isEnabled: boolean) {
  const { isKnown, isSignedIn } = useAudience(isEnabled);
  const options = { refetchInterval: LIVE_REFRESH_MS, placeholderData: keepPreviousData };
  const signedIn = useGetMarketSummary(
    { period },
    { query: { ...options, enabled: isKnown && isSignedIn } },
  );
  const visitor = useGetPublicMarketSummary(
    { period },
    { query: { ...options, enabled: isKnown && !isSignedIn } },
  );
  const result = isSignedIn ? signedIn : visitor;
  const summary = result.data?.status === 200 ? result.data.data : null;
  return {
    summary,
    isSignedIn,
    isLoading: !isKnown || (result.isPending && summary === null),
    error: result.error,
    retry: () => void result.refetch(),
  };
}

/** Plus fortes hausses et baisses, plus actifs, plus volatils d'une classe ou d'une place. */
export function useMarketMovers(
  period: OverviewPeriod,
  selection: { assetClass?: AssetClass; marketCode?: string },
  isEnabled: boolean,
) {
  const { isKnown, isSignedIn } = useAudience(isEnabled);
  const params = { period, limit: MOVERS_PER_RANKING, ...selection };
  const options = { refetchInterval: LIVE_REFRESH_MS, placeholderData: keepPreviousData };
  const signedIn = useListMarketMovers(params, {
    query: { ...options, enabled: isKnown && isSignedIn },
  });
  const visitor = useListPublicMarketMovers(params, {
    query: { ...options, enabled: isKnown && !isSignedIn },
  });
  const result = isSignedIn ? signedIn : visitor;
  const movers = result.data?.status === 200 ? result.data.data : null;
  return {
    movers,
    isSignedIn,
    isLoading: !isKnown || (result.isPending && movers === null),
    error: result.error,
    retry: () => void result.refetch(),
  };
}
